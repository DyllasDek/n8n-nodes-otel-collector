import {
	INodeType,
	INodeTypeDescription,
	NodeConnectionTypes,
	IExecuteFunctions,
	INodeExecutionData,
	IDataObject,
} from 'n8n-workflow';
import { otelCollectorOperations, otelCollectorFields } from './OtelCollectorDescription';
import { LoggerProvider, BatchLogRecordProcessor } from '@opentelemetry/sdk-logs';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-grpc';
import { Resource } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from '@opentelemetry/semantic-conventions';
import { SeverityNumber } from '@opentelemetry/api-logs';

export class OtelCollector implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'OpenTelemetry Collector',
		name: 'otelCollector',
		icon: 'file:otelCollector.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Send logs to OpenTelemetry Collector via OTLP (gRPC)',
		defaults: {
			name: 'OpenTelemetry Collector',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [
			{
				name: 'otelCollectorApi',
				required: true,
			},
		],
		properties: [...otelCollectorOperations, ...otelCollectorFields],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		// Get credentials
		const credentials = await this.getCredentials('otelCollectorApi');
		const protocol = (credentials.protocol as string) || 'http';
		const endpoint = credentials.endpoint as string;
		const serviceName = (credentials.serviceName as string) || 'n8n-service';
		const serviceVersion = (credentials.serviceVersion as string) || '1.0.0';
		const headers = OtelCollector.parseHeaders(credentials.headers as string);

		// Construct full URL with protocol
		// Remove any existing protocol prefix from endpoint to avoid duplication
		const cleanEndpoint = endpoint.replace(/^https?:\/\//, '');
		const fullEndpoint = `${protocol}://${cleanEndpoint}`;

		// Initialize OpenTelemetry Logger Provider
		// Set service.name in Resource to avoid "unknown_service:node" default
		const resource = new Resource({
			[ATTR_SERVICE_NAME]: serviceName,
			[ATTR_SERVICE_VERSION]: serviceVersion,
		});

		const exporter = new OTLPLogExporter({
			url: fullEndpoint,
			headers,
		});

		const loggerProvider = new LoggerProvider({
			resource,
		});

		loggerProvider.addLogRecordProcessor(
			new BatchLogRecordProcessor(exporter, {
				maxExportBatchSize: 512,
				exportTimeoutMillis: 30000,
				scheduledDelayMillis: 5000,
			}),
		);

		const logger = loggerProvider.getLogger('n8n-otel-collector');

		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i) as string;

				if (operation === 'sendLogs') {
					const logDataParam = this.getNodeParameter('logData', i, '={{ $json }}') as string;
					const logLevel = this.getNodeParameter('logLevel', i, 'INFO') as string;

					// Parse log data
					let logData: IDataObject | string | IDataObject[];
					if (logDataParam.startsWith('={{')) {
						logData = items[i].json;
					} else {
						try {
							logData = JSON.parse(logDataParam) as IDataObject | IDataObject[];
						} catch {
							logData = logDataParam;
						}
					}

					const logEntries = Array.isArray(logData) ? logData : [logData];

					for (const logEntry of logEntries) {
						const transformedLog = OtelCollector.transformLogForLoki(logEntry);

						const body =
							typeof logEntry === 'string'
								? logEntry
								: String(transformedLog.body || JSON.stringify(logEntry));

						const severityNumber = OtelCollector.getSeverityNumber(logLevel);
						const logAttributes = OtelCollector.buildLogAttributes(transformedLog);

						logger.emit({
							severityNumber,
							severityText: logLevel,
							body,
							attributes: logAttributes,
						});
					}

					returnData.push({
						json: {
							success: true,
							message: `Successfully sent ${logEntries.length} log entry(ies) to OpenTelemetry Collector`,
							count: logEntries.length,
						},
						pairedItem: { item: i },
					});
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: {
							error: error instanceof Error ? error.message : 'Unknown error occurred',
						},
						pairedItem: { item: i },
					});
					continue;
				}
				throw error;
			}
		}

		// Force flush before returning
		await loggerProvider.forceFlush();

		return [returnData];
	}

	private static parseHeaders(headersParam: string | undefined): Record<string, string> {
		if (!headersParam || headersParam === '{}') {
			return {};
		}

		try {
			const parsed = JSON.parse(headersParam);
			if (typeof parsed === 'object' && parsed !== null) {
				const result: Record<string, string> = {};
				for (const [key, value] of Object.entries(parsed)) {
					result[key] = String(value);
				}
				return result;
			}
			return {};
		} catch {
			return {};
		}
	}

	private static extractField(obj: IDataObject, fieldName: string): string | undefined {
		if (!fieldName || !obj) {
			return undefined;
		}

		// Support dot notation (e.g., "user.name")
		const parts = fieldName.split('.');
		let value: unknown = obj;
		for (const part of parts) {
			if (value && typeof value === 'object' && part in value) {
				value = (value as IDataObject)[part];
			} else {
				return undefined;
			}
		}

		return value !== undefined && value !== null ? String(value) : undefined;
	}

	private static getSeverityNumber(level: string): SeverityNumber {
		switch (level.toUpperCase()) {
			case 'TRACE':
				return SeverityNumber.TRACE;
			case 'DEBUG':
				return SeverityNumber.DEBUG;
			case 'INFO':
				return SeverityNumber.INFO;
			case 'WARN':
				return SeverityNumber.WARN;
			case 'ERROR':
				return SeverityNumber.ERROR;
			case 'FATAL':
				return SeverityNumber.FATAL;
			default:
				return SeverityNumber.INFO;
		}
	}

	private static transformLogForLoki(logEntry: IDataObject | string): IDataObject {
		const transformed: IDataObject = {};

		if (typeof logEntry === 'string') {
			transformed.body = logEntry;
		} else {
			const entry = logEntry as IDataObject;
			const body = OtelCollector.extractField(entry, 'message');
			if (body) {
				transformed.body = body;
			} else if (entry.body) {
				transformed.body = String(entry.body);
			} else if (entry.log) {
				transformed.body = String(entry.log);
			} else {
				transformed.body = JSON.stringify(entry);
			}
		}

		const attributes: IDataObject = {};

		if (typeof logEntry === 'object') {
			const entry = logEntry as IDataObject;
			const entryAttrs = entry.attributes as IDataObject | undefined;

			// Extract attrs.tag field
			let tagValue: string | undefined;
			if (entry.attrs && typeof entry.attrs === 'object') {
				tagValue = (entry.attrs as IDataObject).tag as string | undefined;
			} else if (entryAttrs?.attrs && typeof entryAttrs.attrs === 'object') {
				tagValue = (entryAttrs.attrs as IDataObject).tag as string | undefined;
			} else if (entry.attrs_tag) {
				tagValue = String(entry.attrs_tag);
			}

			// Parse tag (format: image_name|container_name|image_id|container_id)
			if (tagValue) {
				const tagMatch = tagValue.match(/^([^|]+)\|([^|]+)\|([^|]+)\|(.+)$/);
				if (tagMatch) {
					const [, imageName, containerName, imageId, containerId] = tagMatch;
					attributes.attrs = { tag: tagValue };
					attributes.container_id = containerId;
					attributes.image_id = imageId;
					attributes.image_name = imageName;
					if (!attributes.container_name) {
						attributes.container_name = containerName;
					}
				} else {
					attributes.attrs = { tag: tagValue };
				}
			}

			// Extract other fields (priority: direct field > attributes field)
			const extractField = (fieldName: string): void => {
				if (!attributes[fieldName]) {
					if (entry[fieldName]) {
						attributes[fieldName] = String(entry[fieldName]);
					} else if (entryAttrs?.[fieldName]) {
						attributes[fieldName] = String(entryAttrs[fieldName]);
					}
				}
			};

			extractField('container_id');
			extractField('image_id');
			extractField('image_name');
			if (entry.stream || entryAttrs?.stream) {
				attributes.stream = String(entry.stream || entryAttrs?.stream);
			}
		}

		attributes.time = new Date().toISOString();
		transformed.attributes = attributes;

		// Store attributes for OpenTelemetry compatibility
		for (const [key, value] of Object.entries(attributes)) {
			if (key === 'attrs') {
				transformed.attributes_attrs = value;
			} else {
				transformed[`attributes_${key}`] = value;
			}
		}

		return transformed;
	}

	private static buildLogAttributes(
		transformedLog: IDataObject,
	): Record<string, string | { tag: string }> {
		const logAttributes: Record<string, string | { tag: string }> = {};
		const attrsObj = transformedLog.attributes as IDataObject | undefined;

		if (attrsObj && typeof attrsObj === 'object') {
			if (attrsObj.attrs && typeof attrsObj.attrs === 'object') {
				const attrs = attrsObj.attrs as IDataObject;
				if (attrs.tag) {
					logAttributes.attrs = { tag: String(attrs.tag) };
				}
			}

			for (const [key, value] of Object.entries(attrsObj)) {
				if (key !== 'attrs' && value !== null && value !== undefined) {
					logAttributes[key] = String(value);
				}
			}
		}

		return logAttributes;
	}
}
