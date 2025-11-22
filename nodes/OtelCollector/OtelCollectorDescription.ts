import { INodeProperties } from 'n8n-workflow';

export const otelCollectorOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		options: [
			{
				name: 'Send Logs',
				value: 'sendLogs',
				description: 'Send logs to OpenTelemetry Collector',
				action: 'Send logs to open telemetry collector',
			},
		],
		default: 'sendLogs',
	},
];

export const otelCollectorFields: INodeProperties[] = [
	{
		displayName: 'Log Data',
		name: 'logData',
		type: 'json',
		default: '={{ $json }}',
		description:
			'The log data to send. Can be a JSON object or array of log entries. If not specified, the entire input item will be used.',
		displayOptions: {
			show: {
				operation: ['sendLogs'],
			},
		},
	},
	{
		displayName: 'Log Level',
		name: 'logLevel',
		type: 'options',
		options: [
			{
				name: 'Debug',
				value: 'DEBUG',
			},
			{
				name: 'Error',
				value: 'ERROR',
			},
			{
				name: 'Fatal',
				value: 'FATAL',
			},
			{
				name: 'Info',
				value: 'INFO',
			},
			{
				name: 'Trace',
				value: 'TRACE',
			},
			{
				name: 'Warn',
				value: 'WARN',
			},
		],
		default: 'INFO',
		description: 'The log level for the log entries',
		displayOptions: {
			show: {
				operation: ['sendLogs'],
			},
		},
	},
];
