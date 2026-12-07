use base64::{engine::general_purpose::STANDARD, Engine};
use chrono::Utc;
use ed25519_dalek::pkcs8::{DecodePrivateKey, EncodePrivateKey, EncodePublicKey};
use ed25519_dalek::{Signer, SigningKey};
use rand::rngs::OsRng;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashSet;
use std::path::PathBuf;
use sysinfo::System;
use tokio::time::{sleep, Duration};

#[derive(Serialize, Deserialize, Clone)]
struct Identity {
    public_key: String,
    private_key: String,
}

#[derive(Serialize, Deserialize, Clone)]
struct AgentState {
    agent_id: Option<String>,
    host_id: Option<String>,
    organization_id: Option<String>,
    enrolled: bool,
}

#[derive(Deserialize)]
struct EnrollResponse {
    #[serde(rename = "agentId")]
    agent_id: String,
    #[serde(rename = "hostId")]
    host_id: String,
    #[serde(rename = "organizationId")]
    organization_id: String,
}

#[derive(Deserialize)]
struct PullResponse {
    items: Vec<Command>,
}

#[derive(Deserialize, Clone)]
struct Command {
    #[serde(rename = "commandId")]
    command_id: String,
    #[serde(rename = "hostId")]
    host_id: Option<String>,
    #[serde(rename = "authorizationId")]
    authorization_id: Option<String>,
    scope: String,
    signature: String,
    #[serde(rename = "type")]
    command_type: String,
}

fn home() -> PathBuf {
    std::env::var("CINDER_AGENT_HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("data/agent-rs"))
}

fn control() -> String {
    std::env::var("CINDER_CONTROL_URL").unwrap_or_else(|_| "http://127.0.0.1:3100".into())
}

fn ensure_dir() {
    std::fs::create_dir_all(home()).ok();
}

fn load_identity() -> Identity {
    ensure_dir();
    let path = home().join("agent.ed25519.json");
    if let Ok(raw) = std::fs::read_to_string(&path) {
        if let Ok(ident) = serde_json::from_str::<Identity>(&raw) {
            return ident;
        }
    }
    let key = SigningKey::generate(&mut OsRng);
    let private_key = key
        .to_pkcs8_pem(ed25519_dalek::pkcs8::spki::der::pem::LineEnding::LF)
        .expect("pem")
        .to_string();
    let public_key = key
        .verifying_key()
        .to_public_key_pem(ed25519_dalek::pkcs8::spki::der::pem::LineEnding::LF)
        .expect("spki");
    let ident = Identity {
        public_key,
        private_key,
    };
    std::fs::write(&path, serde_json::to_string_pretty(&ident).unwrap()).ok();
    ident
}

fn load_state() -> AgentState {
    let path = home().join("state.json");
    std::fs::read_to_string(path)
        .ok()
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or(AgentState {
            agent_id: None,
            host_id: None,
            organization_id: None,
            enrolled: false,
        })
}

fn save_state(state: &AgentState) {
    ensure_dir();
    std::fs::write(
        home().join("state.json"),
        serde_json::to_string_pretty(state).unwrap(),
    )
    .ok();
}

fn sign_body(private_pem: &str, body: &str) -> String {
    let key = SigningKey::from_pkcs8_pem(private_pem).expect("private key");
    let sig = key.sign(body.as_bytes());
    STANDARD.encode(sig.to_bytes())
}

async fn post(ident: &Identity, path: &str, body: Value) -> Result<reqwest::Response, reqwest::Error> {
    let payload = serde_json::to_string(&body).unwrap();
    let timestamp = Utc::now().to_rfc3339();
    let nonce = Utc::now().timestamp_millis().to_string();
    let to_sign = format!("{timestamp}\n{nonce}\n{payload}");
    let signature = sign_body(&ident.private_key, &to_sign);
    let client = reqwest::Client::new();
    client
        .post(format!("{}{path}", control()))
        .header("content-type", "application/json")
        .header("x-cinder-timestamp", timestamp)
        .header("x-cinder-nonce", nonce)
        .header("x-cinder-signature", signature)
        .header(
            "x-cinder-public-key",
            STANDARD.encode(ident.public_key.as_bytes()),
        )
        .body(payload)
        .send()
        .await
}

fn allowed_type(command: &str) -> bool {
    [
        "GET_SYSTEM_INFO",
        "GET_PROCESS_LIST",
        "GET_NETWORK_STATE",
        "GET_SECURITY_LOGS",
        "COLLECT_FORENSIC_ARTIFACT",
        "STOP_DECLARED_PROCESS",
        "QUARANTINE_DECLARED_ARTIFACT",
        "RESTORE_DECLARED_ARTIFACT",
        "ISOLATE_ENDPOINT",
        "RESTORE_NETWORK",
    ]
    .contains(&command)
}

fn expected_scope(command: &str) -> &'static str {
    match command {
        "GET_SYSTEM_INFO" => "READ_SYSTEM_INFO",
        "GET_PROCESS_LIST" => "READ_PROCESSES",
        "GET_NETWORK_STATE" => "READ_NETWORK_STATE",
        "GET_SECURITY_LOGS" => "READ_SECURITY_LOGS",
        "COLLECT_FORENSIC_ARTIFACT" => "COLLECT_FORENSIC_ARTIFACT",
        "STOP_DECLARED_PROCESS" => "STOP_DECLARED_PROCESS",
        "QUARANTINE_DECLARED_ARTIFACT" => "QUARANTINE_DECLARED_ARTIFACT",
        "RESTORE_DECLARED_ARTIFACT" => "RESTORE_DECLARED_ARTIFACT",
        "ISOLATE_ENDPOINT" => "ISOLATE_ENDPOINT",
        "RESTORE_NETWORK" => "RESTORE_NETWORK",
        _ => "",
    }
}

fn execute(command: &Command) -> (bool, Value, String) {
    if !allowed_type(&command.command_type) {
        return (false, json!({"reason":"unknown command type"}), "unknown command type".into());
    }
    if command.scope != expected_scope(&command.command_type) {
        return (false, json!({"reason":"scope does not match command"}), "scope does not match command".into());
    }
    if command.authorization_id.as_deref().unwrap_or("").is_empty() || command.signature.is_empty() {
        return (false, json!({"reason":"invalid command signature"}), "invalid command signature".into());
    }
    match command.command_type.as_str() {
        "GET_SYSTEM_INFO" => {
            let mut sys = System::new();
            sys.refresh_cpu_all();
            (
                true,
                json!({
                    "hostname": hostname::get().ok().and_then(|h| h.into_string().ok()),
                    "os": System::os_version(),
                    "name": System::name(),
                    "cpus": sys.cpus().len(),
                }),
                String::new(),
            )
        }
        "GET_PROCESS_LIST" => {
            let mut sys = System::new_all();
            sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);
            let names: HashSet<String> = sys
                .processes()
                .values()
                .filter_map(|p| p.name().to_str().map(|n| n.to_string()))
                .take(40)
                .collect();
            (true, json!({ "names": names }), String::new())
        }
        "GET_NETWORK_STATE" => {
            (true, json!({ "hostname": hostname::get().ok().and_then(|h| h.into_string().ok()) }), String::new())
        }
        _ => (
            false,
            json!({"reason":"command not implemented on this agent build"}),
            "command not implemented on this agent build".into(),
        ),
    }
}

async fn enroll(ident: &Identity, state: &mut AgentState) {
    if state.enrolled && state.agent_id.is_some() {
        return;
    }
    let token = std::env::var("CINDER_ENROLL_TOKEN").unwrap_or_default();
    if token.is_empty() {
        eprintln!("CINDER_ENROLL_TOKEN missing — rust agent idle until enrolled");
        return;
    }
    let host = hostname::get()
        .ok()
        .and_then(|h| h.into_string().ok())
        .unwrap_or_else(|| "endpoint".into());
    let res = match post(
        ident,
        "/api/v1/agents/enroll",
        json!({
            "token": token,
            "publicKey": ident.public_key,
            "hostname": host,
            "version": "0.2.0-rust"
        }),
    )
    .await
    {
        Ok(r) => r,
        Err(err) => {
            eprintln!("enroll {err}");
            return;
        }
    };
    if !res.status().is_success() {
        eprintln!("enroll failed {}", res.status());
        return;
    }
    if let Ok(body) = res.json::<EnrollResponse>().await {
        state.agent_id = Some(body.agent_id);
        state.host_id = Some(body.host_id);
        state.organization_id = Some(body.organization_id);
        state.enrolled = true;
        save_state(state);
        println!(
            "enrolled rust agent {} host {}",
            state.agent_id.clone().unwrap_or_default(),
            state.host_id.clone().unwrap_or_default()
        );
    }
}

async fn heartbeat(ident: &Identity, state: &AgentState) {
    let Some(agent_id) = &state.agent_id else { return };
    let _ = post(
        ident,
        "/api/v1/agents/heartbeat",
        json!({ "agentId": agent_id, "hostId": state.host_id, "version": "0.2.0-rust" }),
    )
    .await;
}

async fn pull(ident: &Identity, state: &AgentState) {
    let Some(agent_id) = &state.agent_id else { return };
    let res = match post(
        ident,
        "/api/v1/agents/jobs/pull",
        json!({ "agentId": agent_id, "hostId": state.host_id }),
    )
    .await
    {
        Ok(r) => r,
        Err(_) => return,
    };
    if !res.status().is_success() {
        return;
    }
    let body = match res.json::<PullResponse>().await {
        Ok(b) => b,
        Err(_) => return,
    };
    for command in body.items {
        if let (Some(expected), Some(actual)) = (&state.host_id, &command.host_id) {
            if expected != actual {
                eprintln!("refuse job {} host mismatch", command.command_id);
                continue;
            }
        }
        let (ok, output, _reason) = execute(&command);
        let _ = post(
            ident,
            &format!("/api/v1/agents/jobs/{}/result", command.command_id),
            json!({ "agentId": agent_id, "ok": ok, "output": output }),
        )
        .await;
    }
}

#[tokio::main]
async fn main() {
    println!("cinder rust agent starting");
    let ident = load_identity();
    let mut state = load_state();
    loop {
        enroll(&ident, &mut state).await;
        heartbeat(&ident, &state).await;
        pull(&ident, &state).await;
        sleep(Duration::from_secs(8)).await;
    }
}
