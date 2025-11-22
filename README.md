# OpenTelemetry Collector Node for n8n

![OpenTelemetry n8n Integration](https://img.shields.io/badge/OpenTelemetry-n8n-orange?style=flat-square)

This node allows you to send logs to OpenTelemetry Collector via OTLP (gRPC) in n8n workflows.

## Features

### Log Operations

1. **Send Logs** - Send log entries to OpenTelemetry Collector via OTLP gRPC protocol

## Installation

1. Make sure you have Node.js version 20.15 or higher installed
2. Install dependencies: `npm install`
3. Build the project: `npm run build`

## Setting up credentials

1. **Protocol** - The protocol to use for the gRPC connection (HTTP or HTTPS, default: HTTP)
2. **Collector Endpoint** - The OpenTelemetry Collector gRPC endpoint address without protocol prefix (default: `localhost:4317`)
   - Example: `localhost:4317` or `collector.example.com:4317`
   - Do not include `http://` or `https://` prefix
3. **Service Name** - The service name to use for telemetry data (default: `n8n-service`)
4. **Service Version** - The service version to use for telemetry data (default: `1.0.0`)
5. **Headers** - Additional headers to send with the request (JSON object, optional)

## Usage

### Send Logs

Sends log entries to OpenTelemetry Collector. The logs are automatically transformed to match Loki-compatible format.

**Parameters:**
- `Log Data` - The log data to send. Can be a JSON object, array of log entries, or plain text. If not specified, the entire input item will be used.
- `Log Level` - The log level for the log entries (Trace, Debug, Info, Warn, Error, Fatal). Default: Info

**Log Data Format:**

The node accepts various input formats:

1. **Plain text:**
   ```
   "This is a log message"
   ```

2. **JSON object:**
   ```json
   {
     "message": "Log message",
     "container_id": "abc123",
     "image_name": "my-app:latest",
     "stream": "stdout"
   }
   ```

3. **Array of log entries:**
   ```json
   [
     { "message": "First log" },
     { "message": "Second log" }
   ]
   ```

4. **Docker log format with attrs.tag:**
   ```json
   {
     "attrs": {
       "tag": "registry.example.com/app:latest|container_name|sha256:abc123|container_id_123"
     },
     "log": "Log message content",
     "stream": "stdout"
   }
   ```

**Returns:**
- Success message with count of sent log entries

## Log Transformation

The node automatically transforms logs to match the expected format for Loki:

- Extracts `attrs.tag` and parses it to extract `image_name`, `container_name`, `image_id`, and `container_id`
- Sets timestamp automatically (not user-definable)
- Structures attributes in nested format compatible with OpenTelemetry and Loki
- Handles plain text, JSON objects, and arrays of log entries

## Usage examples

### Send a simple log message

```json
{
  "operation": "sendLogs",
  "logData": "This is a log message",
  "logLevel": "INFO"
}
```

### Send structured log data

```json
{
  "operation": "sendLogs",
  "logData": {
    "message": "User logged in",
    "user_id": "12345",
    "container_id": "abc123",
    "image_name": "my-app:latest"
  },
  "logLevel": "INFO"
}
```

### Send Docker container logs

```json
{
  "operation": "sendLogs",
  "logData": {
    "attrs": {
      "tag": "registry.example.com/app:latest|my-container|sha256:abc123|def456"
    },
    "log": "Container log message",
    "stream": "stdout"
  },
  "logLevel": "INFO"
}
```

## Compatibility

- **n8n version**: Compatible with n8n community nodes API version 1
- **Node.js**: Requires Node.js 20.15 or higher
- **OpenTelemetry Collector**: Compatible with OpenTelemetry Collector that supports OTLP gRPC endpoint

## Security

- Credentials are stored in encrypted form in n8n
- Use secure endpoints for production environments
- Ensure proper network security for gRPC connections

## Support

If you encounter problems:
1. Check the correctness of OpenTelemetry Collector endpoint
2. Ensure the collector is running and accessible
3. Verify the service name and version are correctly configured
4. Check n8n logs for additional error information

## Resources

* [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
* [OpenTelemetry Documentation](https://opentelemetry.io/docs/)
* [OpenTelemetry Collector Documentation](https://opentelemetry.io/docs/collector/)

## License

MIT License
