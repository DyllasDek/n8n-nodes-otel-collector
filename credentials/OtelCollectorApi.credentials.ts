import { ICredentialType, ICredentialTestRequest, Icon, INodeProperties } from 'n8n-workflow';

export class OtelCollectorApi implements ICredentialType {
	name = 'otelCollectorApi';
	displayName = 'OpenTelemetry Collector API';
	icon: Icon = 'file:../credentials/otelCollector.svg';
	documentationUrl = 'https://opentelemetry.io/docs/collector/';
	testedBy = 'otelCollector';
	properties: INodeProperties[] = [
		{
			displayName: 'Protocol',
			name: 'protocol',
			type: 'options',
			options: [
				{
					name: 'HTTP',
					value: 'http',
				},
				{
					name: 'HTTPS',
					value: 'https',
				},
			],
			default: 'http',
			description: 'The protocol to use for the gRPC connection',
			required: true,
		},
		{
			displayName: 'Collector Endpoint',
			name: 'endpoint',
			type: 'string',
			default: 'localhost:4317',
			description:
				'The OpenTelemetry Collector gRPC endpoint address (without http:// or https:// prefix). Example: localhost:4317 or collector.example.com:4317',
			placeholder: 'localhost:4317',
			required: true,
		},
		{
			displayName: 'Service Name',
			name: 'serviceName',
			type: 'string',
			default: 'n8n-service',
			description: 'The service name to use for telemetry data',
			required: true,
		},
		{
			displayName: 'Service Version',
			name: 'serviceVersion',
			type: 'string',
			default: '1.0.0',
			description: 'The service version to use for telemetry data',
		},
		{
			displayName: 'Headers',
			name: 'headers',
			type: 'json',
			default: '{}',
			description: 'Additional headers to send with the request (JSON object)',
		},
	];

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.protocol || "http"}}://{{$credentials.endpoint}}',
			url: '',
			method: 'GET',
		},
	};
}
