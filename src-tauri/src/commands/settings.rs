use crate::db;

#[tauri::command]
pub fn save_setting(key: String, value: String) -> Result<(), String> {
    db::set_setting(&key, &value).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn load_setting(key: String) -> Result<Option<String>, String> {
    db::get_setting(&key).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn remove_setting(key: String) -> Result<(), String> {
    db::delete_setting(&key).map_err(|e| e.to_string())
}

/// Test whether a DeepSeek API key is valid by sending a minimal request.
/// Returns Ok(model_name) on success, Err(reason) on failure.
#[tauri::command]
pub async fn test_cloud_api(api_key: String) -> Result<String, String> {
    let key = api_key.trim().to_string();
    if key.is_empty() {
        return Err("No API key provided".to_string());
    }

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .map_err(|e| format!("HTTP client error: {}", e))?;

    let body = serde_json::json!({
        "model": "deepseek-chat",
        "max_tokens": 5,
        "messages": [{"role": "user", "content": "Reply with OK"}],
    });

    let resp = client
        .post("https://api.deepseek.com/chat/completions")
        .header("Authorization", format!("Bearer {}", key))
        .header("Content-Type", "application/json")
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Connection failed: {}", e))?;

    if resp.status().is_success() {
        Ok("deepseek-chat".to_string())
    } else {
        let status = resp.status().as_u16();
        let text = resp.text().await.unwrap_or_default();
        let hint = if status == 401 || status == 403 {
            "Invalid or expired API key".to_string()
        } else if status == 429 {
            "Rate limit exceeded — key is valid but quota reached".to_string()
        } else {
            format!("HTTP {}: {}", status, &text[..text.len().min(120)])
        };
        Err(hint)
    }
}
