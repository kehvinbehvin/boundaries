# Telnyx API Integration with Go

This guide covers how to integrate Telnyx's programmable communications services with Go applications, focusing on phone number purchasing, voice calling, and SMS functionality.

## Quick Start

### Installation

```bash
go get github.com/team-telnyx/telnyx-go
```

### Authentication Setup

```go
package main

import (
    "context"
    "log"
    "github.com/team-telnyx/telnyx-go"
)

func newClient() *telnyx.APIClient {
    config := telnyx.NewConfiguration()
    config.AddDefaultHeader("Authorization", "Bearer YOUR_API_KEY")
    return telnyx.NewAPIClient(config)
}
```

## API Architecture

- **Base URL**: `https://api.telnyx.com/v2`
- **Authentication**: Bearer token in Authorization header
- **Format**: RESTful JSON API
- **Rate Limiting**: Standard HTTP 429 responses

## Phone Number Management

### Search Available Numbers

```go
func searchNumbers(ctx context.Context, client *telnyx.APIClient) {
    req := client.NumberSearchApi.ListAvailablePhoneNumbers(ctx)
    req = req.FilterCountryCode("US")
    req = req.FilterPhoneNumberType("local")
    req = req.FilterLimit(10)
    
    resp, _, err := req.Execute()
    if err != nil {
        log.Fatal(err)
    }
    
    for _, number := range resp.Data {
        log.Printf("Available: %s", *number.PhoneNumber)
    }
}
```

### Reserve Numbers

```go
func reserveNumber(ctx context.Context, client *telnyx.APIClient, phoneNumber string) {
    req := telnyx.CreateNumberReservationRequest{
        PhoneNumbers: []string{phoneNumber},
    }
    
    resp, _, err := client.NumberReservationsApi.CreateNumberReservation(ctx).CreateNumberReservationRequest(req).Execute()
    if err != nil {
        log.Fatal(err)
    }
    
    log.Printf("Reserved number: %s, expires at: %s", 
        *resp.Data[0].PhoneNumber, 
        resp.Data[0].ExpiredAt.String())
}
```

### Purchase Numbers

```go
func purchaseNumber(ctx context.Context, client *telnyx.APIClient, phoneNumber string) {
    req := telnyx.CreateNumberOrderRequest{
        PhoneNumbers: []telnyx.NumberOrderPhoneNumber{
            {PhoneNumber: telnyx.PtrString(phoneNumber)},
        },
    }
    
    resp, _, err := client.NumberOrdersApi.CreateNumberOrder(ctx).CreateNumberOrderRequest(req).Execute()
    if err != nil {
        log.Fatal(err)
    }
    
    log.Printf("Order ID: %s, Status: %s", *resp.Data[0].Id, *resp.Data[0].Status)
}
```

### List Owned Numbers

```go
func listOwnedNumbers(ctx context.Context, client *telnyx.APIClient) {
    resp, _, err := client.PhoneNumbersApi.ListPhoneNumbers(ctx).Execute()
    if err != nil {
        log.Fatal(err)
    }
    
    for _, number := range resp.Data {
        log.Printf("Owned: %s, Status: %s", *number.PhoneNumber, *number.Status)
    }
}
```

## Voice Calling

### Make Outbound Call

```go
func makeCall(ctx context.Context, client *telnyx.APIClient) {
    req := telnyx.CreateCallRequest{
        ConnectionId: telnyx.PtrString("YOUR_CONNECTION_ID"),
        To:           telnyx.PtrString("+15555551234"),
        From:         telnyx.PtrString("+15555556789"),
        TimeoutSecs:  telnyx.PtrInt32(30),
    }
    
    call, _, err := client.CallsApi.CreateCall(ctx).CreateCallRequest(req).Execute()
    if err != nil {
        log.Fatal(err)
    }
    
    log.Printf("Call initiated, Control ID: %s", *call.Data.CallControlId)
}
```

### Answer Call

```go
func answerCall(ctx context.Context, client *telnyx.APIClient, callControlId string) {
    req := telnyx.AnswerRequest{
        ClientState: telnyx.PtrString("call-answered"),
    }
    
    _, _, err := client.CallsApi.CallAnswer(ctx, callControlId).AnswerRequest(req).Execute()
    if err != nil {
        log.Fatal(err)
    }
    
    log.Printf("Call answered: %s", callControlId)
}
```

### Hangup Call

```go
func hangupCall(ctx context.Context, client *telnyx.APIClient, callControlId string) {
    req := telnyx.HangupRequest{
        ClientState: telnyx.PtrString("call-ended"),
    }
    
    _, _, err := client.CallsApi.CallHangup(ctx, callControlId).HangupRequest(req).Execute()
    if err != nil {
        log.Fatal(err)
    }
    
    log.Printf("Call ended: %s", callControlId)
}
```

## SMS Functionality

### Send SMS

```go
func sendSMS(ctx context.Context, client *telnyx.APIClient) {
    req := telnyx.SendMessageRequest{
        From: telnyx.PtrString("+15555556789"),
        To:   telnyx.PtrString("+15555554321"),
        Text: telnyx.PtrString("Hello from Telnyx Go SDK!"),
        Type: telnyx.PtrString("SMS"),
    }
    
    msg, _, err := client.MessagesApi.SendMessage(ctx).SendMessageRequest(req).Execute()
    if err != nil {
        log.Fatal(err)
    }
    
    log.Printf("SMS sent, Message ID: %s", *msg.Data.Id)
}
```

### Send MMS

```go
func sendMMS(ctx context.Context, client *telnyx.APIClient) {
    req := telnyx.SendMessageRequest{
        From: telnyx.PtrString("+15555556789"),
        To:   telnyx.PtrString("+15555554321"),
        Text: telnyx.PtrString("Check out this image!"),
        Type: telnyx.PtrString("MMS"),
        Media: []string{"https://example.com/image.jpg"},
    }
    
    msg, _, err := client.MessagesApi.SendMessage(ctx).SendMessageRequest(req).Execute()
    if err != nil {
        log.Fatal(err)
    }
    
    log.Printf("MMS sent, Message ID: %s", *msg.Data.Id)
}
```

### Get Message Status

```go
func getMessageStatus(ctx context.Context, client *telnyx.APIClient, messageId string) {
    msg, _, err := client.MessagesApi.GetMessage(ctx, messageId).Execute()
    if err != nil {
        log.Fatal(err)
    }
    
    log.Printf("Message Status: %s, Direction: %s", 
        *msg.Data.DeliveryStatus, 
        *msg.Data.Direction)
}
```

## Webhook Handling

### HTTP Server for Webhooks

```go
package main

import (
    "encoding/json"
    "log"
    "net/http"
    "github.com/team-telnyx/telnyx-go"
)

type WebhookEvent struct {
    Data telnyx.Event `json:"data"`
    Meta struct {
        Attempt     int    `json:"attempt"`
        DeliveredTo string `json:"delivered_to"`
    } `json:"meta"`
}

func handleSMSWebhook(w http.ResponseWriter, r *http.Request) {
    var event WebhookEvent
    if err := json.NewDecoder(r.Body).Decode(&event); err != nil {
        http.Error(w, err.Error(), http.StatusBadRequest)
        return
    }
    
    switch *event.Data.EventType {
    case "message.received":
        log.Printf("Received SMS from %s: %s", 
            *event.Data.Payload.From.PhoneNumber, 
            *event.Data.Payload.Text)
    case "message.sent":
        log.Printf("SMS delivered to %s", 
            *event.Data.Payload.To[0].PhoneNumber)
    }
    
    w.WriteHeader(http.StatusOK)
}

func handleVoiceWebhook(w http.ResponseWriter, r *http.Request) {
    var event WebhookEvent
    if err := json.NewDecoder(r.Body).Decode(&event); err != nil {
        http.Error(w, err.Error(), http.StatusBadRequest)
        return
    }
    
    switch *event.Data.EventType {
    case "call.initiated":
        log.Printf("Call initiated: %s", *event.Data.Payload.CallControlId)
    case "call.answered":
        log.Printf("Call answered: %s", *event.Data.Payload.CallControlId)
    case "call.hangup":
        log.Printf("Call ended: %s", *event.Data.Payload.CallControlId)
    }
    
    w.WriteHeader(http.StatusOK)
}

func main() {
    http.HandleFunc("/webhooks/sms", handleSMSWebhook)
    http.HandleFunc("/webhooks/voice", handleVoiceWebhook)
    
    log.Println("Webhook server starting on :8080")
    log.Fatal(http.ListenAndServe(":8080", nil))
}
```

## Configuration

### Connection Setup

1. **Create Connection**: In Telnyx Mission Control Portal
2. **Configure Webhook URLs**: Set endpoints for call/SMS events
3. **Note Connection ID**: Use in API calls

### Messaging Profile

```go
func createMessagingProfile(ctx context.Context, client *telnyx.APIClient) {
    req := telnyx.CreateMessagingProfileRequest{
        Name:       telnyx.PtrString("Go App Profile"),
        WebhookUrl: telnyx.PtrString("https://yourapp.com/webhooks/sms"),
    }
    
    profile, _, err := client.MessagingProfilesApi.CreateMessagingProfile(ctx).CreateMessagingProfileRequest(req).Execute()
    if err != nil {
        log.Fatal(err)
    }
    
    log.Printf("Messaging Profile created: %s", *profile.Data.Id)
}
```

## Error Handling

```go
func handleTelnyxError(err error) {
    if apiErr, ok := err.(*telnyx.APIError); ok {
        log.Printf("API Error: %d - %s", apiErr.Code, apiErr.Message)
        for _, detail := range apiErr.Details {
            log.Printf("Detail: %s", detail)
        }
    } else {
        log.Printf("Other error: %v", err)
    }
}
```

## Pricing Overview

- **Phone Numbers**: 
  - Local: ~$0.99/month
  - Toll-free: ~$2.00/month
  - SMS/MMS capable: +$0.10/month per number

- **SMS/MMS**:
  - Outbound SMS: $0.004 per message part
  - Outbound MMS: $0.015 + carrier fees
  - Inbound: Free

- **Voice Calls**:
  - Outbound: $0.002-$0.005 per minute
  - Inbound: $0.004 per minute

## Best Practices

1. **Security**: Store API keys securely, use HTTPS for webhooks
2. **Error Handling**: Implement retries and proper error logging
3. **Webhooks**: Acknowledge with HTTP 200 to avoid retries
4. **Rate Limiting**: Respect API limits and implement backoff
5. **Testing**: Use Telnyx's test credentials for development

## Resources

- [Telnyx Go SDK](https://github.com/team-telnyx/telnyx-go)
- [API Documentation](https://developers.telnyx.com/api)
- [Mission Control Portal](https://portal.telnyx.com)
- [Webhook Documentation](https://developers.telnyx.com/docs/webhooks)