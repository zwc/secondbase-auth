#!/bin/bash

# Run integration tests with DNS resolution forced
# This works around local DNS caching issues

# Get the IP address
IP=$(dig +short auth.zwc.se | head -1)

if [ -z "$IP" ]; then
  echo "❌ Could not resolve auth.zwc.se"
  echo "   Please wait for DNS propagation"
  exit 1
fi

echo "✅ Resolved auth.zwc.se to $IP"
echo "🧪 Running integration tests..."
echo ""

# Add to /etc/hosts temporarily (requires sudo)
if [ "$1" = "--add-hosts" ]; then
  echo "Adding to /etc/hosts..."
  echo "$IP auth.zwc.se" | sudo tee -a /etc/hosts
  trap "sudo sed -i '' '/$IP auth.zwc.se/d' /etc/hosts" EXIT
fi

# Run tests
bun run test:integration
