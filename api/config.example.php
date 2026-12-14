<?php
// Copy to config.local.php on the server. Never paste API keys into src/.
// Environment variables of the same names take precedence.
return [
    'FRED_API_KEY' => '',
    'ETHERSCAN_API_KEY' => '',
    'COINGECKO_DEMO_API_KEY' => '', // Optional free Demo: https://www.coingecko.com/en/api/pricing
    'BLOCKSCOUT_API_KEY' => '', // Free: https://dev.blockscout.com/
    'ALPHA_VANTAGE_API_KEY' => '', // Free: https://www.alphavantage.co/support/#api-key
    // Optional SEC bot identification; use your own contact if required by your host/provider.
 'SEC_USER_AGENT' => '',
 'GDELT_IPV4_ONLY' => '0', // Optional GDELT-only IPv4 test; 0 = automatic. No proxy or TLS bypass.
    'DATA_USE' => 'private', // Personal research; this label is not access control. Protect the hosting folder.
    'PRIVATE_HOST_AUTH_REQUIRED' => '1', // Default: data endpoints need verified hosting auth (REMOTE_USER).
    'DATA_DIR' => '', // Absolute durable directory OUTSIDE the web root; required for snapshots.
    'TRACKED_WALLETS_JSON' => '[]', // Up to 10 public addresses: [{"label":"My watch","chain":"ethereum","address":"0x..."}]
    'LLM_MODEL' => '', // Optional existing Ollama model at 127.0.0.1:11434 on the PHP host. Empty = deterministic assistant.
    'MCP_TOKEN' => '', // At least 32 random characters. Empty disables remote MCP.
    'CACHE_DIR' => '', // Optional absolute directory outside the public document root.
];
