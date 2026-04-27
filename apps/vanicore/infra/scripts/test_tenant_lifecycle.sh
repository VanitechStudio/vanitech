#!/usr/bin/env bash

set -uo pipefail

VANICORE_BASE_URL="${VANICORE_BASE_URL:-http://127.0.0.1:8101/api/v1}"
PECS_BASE_URL="${PECS_BASE_URL:-http://127.0.0.1:8001/api/v1}"

VANICORE_ADMIN_EMAIL="${VANICORE_ADMIN_EMAIL:-${ADMIN_EMAIL:-}}"
VANICORE_ADMIN_PASSWORD="${VANICORE_ADMIN_PASSWORD:-${ADMIN_PASSWORD:-}}"
PECS_ADMIN_EMAIL="${PECS_ADMIN_EMAIL:-$VANICORE_ADMIN_EMAIL}"
PECS_ADMIN_PASSWORD="${PECS_ADMIN_PASSWORD:-$VANICORE_ADMIN_PASSWORD}"

VANICORE_PRODUCT_ID="${VANICORE_PRODUCT_ID:-}"
PRODUCT_CODE="${PRODUCT_CODE:-VANIUM}"
TENANT_PLAN="${TENANT_PLAN:-trial}"
INITIAL_QUOTA_BYTES="${INITIAL_QUOTA_BYTES:-10485760}"

REQUEST_TIMEOUT_SECONDS="${REQUEST_TIMEOUT_SECONDS:-45}"
POLL_SECONDS="${POLL_SECONDS:-2}"
MAX_PROVISION_ATTEMPTS="${MAX_PROVISION_ATTEMPTS:-30}"
MAX_WORKSPACE_LOOKUP_ATTEMPTS="${MAX_WORKSPACE_LOOKUP_ATTEMPTS:-20}"
MAX_USAGE_POLL_ATTEMPTS="${MAX_USAGE_POLL_ATTEMPTS:-8}"

RUN_ID="${RUN_ID:-$(date -u +%Y%m%dT%H%M%SZ)-$RANDOM}"
TENANT_NAME="${TENANT_NAME:-phase6f-${RUN_ID}}"
TENANT_SLUG="${TENANT_SLUG:-$(printf '%s' "$TENANT_NAME" | tr '[:upper:]' '[:lower:]' | tr -cs 'a-z0-9-' '-' | sed 's/^-*//;s/-*$//;s/--*/-/g')}"
TENANT_SUBDOMAIN="${TENANT_SUBDOMAIN:-$TENANT_SLUG}"

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/vanicore-phase6f-${RUN_ID}-XXXX")"
LAST_METHOD=""
LAST_URL=""
LAST_STATUS=""
LAST_BODY=""

PASS_COUNT=0
FAIL_COUNT=0
SKIP_COUNT=0
CRITICAL_FAIL_COUNT=0

VANICORE_TOKEN=""
PECS_TOKEN=""
PRODUCT_ID=""
TENANT_ID=""
TENANT_STATUS=""
TENANT_PROVISION_STATUS=""
TENANT_WORKSPACE_ID=""
TENANT_WORKSPACE_NAME=""
ACTIVE_FOLDER_ID=""
USAGE_BEFORE=0
USAGE_AFTER_ACTIVE_UPLOAD=0
USAGE_CURRENT=0
LOW_QUOTA_BYTES=1
RESTORED_QUOTA_BYTES=0

cleanup_tmp_dir() {
  rm -rf "$TMP_DIR"
}
trap cleanup_tmp_dir EXIT

record_result() {
  local label="$1"
  local step="$2"
  local endpoint="$3"
  local status="$4"
  local summary="$5"
  printf '[%s] %s | endpoint=%s | status=%s | %s\n' "$label" "$step" "$endpoint" "$status" "$summary"
}

record_pass() {
  local step="$1"
  local summary="$2"
  PASS_COUNT=$((PASS_COUNT + 1))
  record_result "PASS" "$step" "$LAST_METHOD $LAST_URL" "$LAST_STATUS" "$summary"
}

record_fail() {
  local step="$1"
  local summary="$2"
  local severity="${3:-non_critical}"
  FAIL_COUNT=$((FAIL_COUNT + 1))
  if [ "$severity" = "critical" ]; then
    CRITICAL_FAIL_COUNT=$((CRITICAL_FAIL_COUNT + 1))
  fi
  record_result "FAIL" "$step" "$LAST_METHOD $LAST_URL" "$LAST_STATUS" "$summary"
}

record_skip() {
  local step="$1"
  local summary="$2"
  SKIP_COUNT=$((SKIP_COUNT + 1))
  record_result "SKIP" "$step" "-" "-" "$summary"
}

require_cmd() {
  local cmd="$1"
  if command -v "$cmd" >/dev/null 2>&1; then
    return 0
  fi
  LAST_METHOD="PRECHECK"
  LAST_URL="$cmd"
  LAST_STATUS="missing"
  LAST_BODY="$TMP_DIR/missing-$cmd.txt"
  printf 'missing command: %s\n' "$cmd" > "$LAST_BODY"
  record_fail "Prerequisite check" "Missing required command '$cmd'" "critical"
  return 1
}

short_text() {
  local value="${1:-}"
  printf '%s' "$value" | tr '\r\n' ' ' | sed 's/[[:space:]]\+/ /g' | cut -c1-220
}

response_summary() {
  local body_file="$1"

  if [ ! -s "$body_file" ]; then
    printf 'empty response body'
    return
  fi

  if jq -e . "$body_file" >/dev/null 2>&1; then
    local summary=""
    summary="$({
      jq -r '
        if (.detail? | type) == "string" then
          "detail=" + .detail
        elif (.message? | type) == "string" then
          "message=" + .message
        elif (.status? | type) == "string" then
          "status=" + .status
        elif (.items? | type) == "array" then
          "items=" + ((.items | length) | tostring)
        elif (.workspaces? | type) == "array" then
          "workspaces=" + ((.workspaces | length) | tostring)
        elif (.entity? | type) == "object" then
          "entity_id=" + ((.entity.id // "n/a") | tostring)
        elif type == "array" then
          "array_items=" + (length | tostring)
        else
          "json_keys=" + ((keys | join(",")) | tostring)
        end
      ' "$body_file" 2>/dev/null
    } || true)"
    short_text "$summary"
    return
  fi

  short_text "$(cat "$body_file")"
}

http_request() {
  local method="$1"
  local url="$2"
  shift 2

  LAST_METHOD="$method"
  LAST_URL="$url"
  LAST_BODY="$TMP_DIR/resp-$(date -u +%s)-$RANDOM.json"

  local err_file="$TMP_DIR/curl-err-$(date -u +%s)-$RANDOM.log"
  local curl_status=""

  curl_status="$(
    curl -sS \
      --connect-timeout 10 \
      --max-time "$REQUEST_TIMEOUT_SECONDS" \
      -X "$method" \
      -o "$LAST_BODY" \
      -w "%{http_code}" \
      "$url" \
      "$@" \
      2>"$err_file"
  )"
  local curl_exit=$?

  if [ "$curl_exit" -ne 0 ]; then
    LAST_STATUS="000"
    {
      printf 'curl_exit=%s\n' "$curl_exit"
      cat "$err_file"
    } > "$LAST_BODY"
    rm -f "$err_file"
    return 1
  fi

  LAST_STATUS="$curl_status"
  rm -f "$err_file"
  return 0
}

auth_request() {
  local token="$1"
  local method="$2"
  local url="$3"
  shift 3
  http_request "$method" "$url" -H "Authorization: Bearer $token" "$@"
}

login_and_capture_token() {
  local base_url="$1"
  local email="$2"
  local password="$3"
  local label="$4"
  local criticality="${5:-critical}"

  if [ -z "$email" ] || [ -z "$password" ]; then
    LAST_METHOD="POST"
    LAST_URL="$base_url/auth/login"
    LAST_STATUS="-"
    LAST_BODY="$TMP_DIR/${label// /_}-missing-creds.json"
    printf 'missing credentials\n' > "$LAST_BODY"
    record_fail "$label login" "Missing credentials" "$criticality"
    return 1
  fi

  local payload
  payload="$(jq -nc --arg email "$email" --arg password "$password" '{email: $email, password: $password}')"
  http_request "POST" "$base_url/auth/login" -H "Content-Type: application/json" -d "$payload"

  if [ "$LAST_STATUS" != "200" ]; then
    record_fail "$label login" "$(response_summary "$LAST_BODY")" "$criticality"
    return 1
  fi

  local token=""
  token="$(jq -er '.access_token // empty' "$LAST_BODY" 2>/dev/null || true)"
  if [ -z "$token" ]; then
    record_fail "$label login" "Login succeeded but access_token is missing" "$criticality"
    return 1
  fi

  record_pass "$label login" "token_issued (hidden)"
  printf '%s' "$token"
  return 0
}

extract_tenant_fields() {
  local file="$1"
  TENANT_STATUS="$(jq -r '.status // ""' "$file" 2>/dev/null || true)"
  TENANT_PROVISION_STATUS="$(jq -r '.provision_status // ""' "$file" 2>/dev/null || true)"
}

poll_tenant_until_terminal() {
  local attempt=1
  while [ "$attempt" -le "$MAX_PROVISION_ATTEMPTS" ]; do
    auth_request "$VANICORE_TOKEN" "GET" "$VANICORE_BASE_URL/tenants/$TENANT_ID"
    if [ "$LAST_STATUS" != "200" ]; then
      record_fail "Tenant provisioning poll" "$(response_summary "$LAST_BODY")" "critical"
      return 1
    fi

    extract_tenant_fields "$LAST_BODY"
    local normalized
    normalized="$(printf '%s' "$TENANT_PROVISION_STATUS" | tr '[:upper:]' '[:lower:]')"
    if [ "$normalized" = "active" ]; then
      record_pass "Tenant provisioning poll" "provision_status=active status=${TENANT_STATUS:-unknown}"
      return 0
    fi
    if [ "$normalized" = "failed" ]; then
      record_fail "Tenant provisioning poll" "provision_status=failed status=${TENANT_STATUS:-unknown}" "critical"
      return 1
    fi

    sleep "$POLL_SECONDS"
    attempt=$((attempt + 1))
  done

  record_fail "Tenant provisioning poll" "Timed out waiting for active provision_status" "critical"
  return 1
}

resolve_product_id() {
  if [ -n "$VANICORE_PRODUCT_ID" ]; then
    PRODUCT_ID="$VANICORE_PRODUCT_ID"
    LAST_METHOD="GET"
    LAST_URL="$VANICORE_BASE_URL/products"
    LAST_STATUS="200"
    LAST_BODY="$TMP_DIR/product-id-source.json"
    printf '{"source":"env"}\n' > "$LAST_BODY"
    record_pass "Resolve product" "Using VANICORE_PRODUCT_ID from environment"
    return 0
  fi

  auth_request "$VANICORE_TOKEN" "GET" "$VANICORE_BASE_URL/products"
  if [ "$LAST_STATUS" != "200" ]; then
    record_fail "Resolve product" "$(response_summary "$LAST_BODY")" "critical"
    return 1
  fi

  local normalized_code
  normalized_code="$(printf '%s' "$PRODUCT_CODE" | tr '[:lower:]' '[:upper:]')"
  PRODUCT_ID="$(jq -r --arg code "$normalized_code" '(.[] | select((.code // "") | ascii_upcase == $code) | .id) // empty' "$LAST_BODY" | head -n1)"

  if [ -z "$PRODUCT_ID" ]; then
    PRODUCT_ID="$(jq -r '(.[] | select((.connector_type // "") == "pecs") | .id) // empty' "$LAST_BODY" | head -n1)"
  fi

  if [ -z "$PRODUCT_ID" ]; then
    record_fail "Resolve product" "No matching product found. Set PRODUCT_CODE or VANICORE_PRODUCT_ID." "critical"
    return 1
  fi

  record_pass "Resolve product" "product_id_resolved"
  return 0
}

create_validation_tenant() {
  local payload
  payload="$(jq -nc \
    --arg product_id "$PRODUCT_ID" \
    --arg name "$TENANT_NAME" \
    --arg slug "$TENANT_SLUG" \
    --arg subdomain "$TENANT_SUBDOMAIN" \
    --arg plan "$TENANT_PLAN" \
    --argjson quota_bytes "$INITIAL_QUOTA_BYTES" \
    '{product_id: $product_id, name: $name, slug: $slug, subdomain: $subdomain, plan: $plan, quota_bytes: $quota_bytes}')"

  auth_request "$VANICORE_TOKEN" "POST" "$VANICORE_BASE_URL/tenants" -H "Content-Type: application/json" -d "$payload"
  if [ "$LAST_STATUS" != "201" ]; then
    record_fail "Create tenant" "$(response_summary "$LAST_BODY")" "critical"
    return 1
  fi

  TENANT_ID="$(jq -r '.id // empty' "$LAST_BODY" 2>/dev/null || true)"
  if [ -z "$TENANT_ID" ]; then
    record_fail "Create tenant" "Tenant created response missing id" "critical"
    return 1
  fi

  extract_tenant_fields "$LAST_BODY"
  record_pass "Create tenant" "tenant_id=${TENANT_ID} provision_status=${TENANT_PROVISION_STATUS:-unknown}"
  return 0
}

resolve_pecs_workspace_for_tenant() {
  local expected_workspace_name="${TENANT_NAME} Workspace"
  local attempt=1

  while [ "$attempt" -le "$MAX_WORKSPACE_LOOKUP_ATTEMPTS" ]; do
    auth_request "$PECS_TOKEN" "GET" "$PECS_BASE_URL/workspaces/me"
    if [ "$LAST_STATUS" != "200" ]; then
      record_fail "Resolve PECS workspace" "$(response_summary "$LAST_BODY")" "critical"
      return 1
    fi

    TENANT_WORKSPACE_ID="$(jq -r \
      --arg slug "$TENANT_SLUG" \
      --arg expected_name "$expected_workspace_name" \
      '.workspaces
        | map(select((.type // "") == "tenant"))
        | map(select((.slug // "") == $slug or (.name // "") == $expected_name))
        | .[0].id // empty' "$LAST_BODY")"

    TENANT_WORKSPACE_NAME="$(jq -r \
      --arg slug "$TENANT_SLUG" \
      --arg expected_name "$expected_workspace_name" \
      '.workspaces
        | map(select((.type // "") == "tenant"))
        | map(select((.slug // "") == $slug or (.name // "") == $expected_name))
        | .[0].name // empty' "$LAST_BODY")"

    if [ -n "$TENANT_WORKSPACE_ID" ]; then
      record_pass "Resolve PECS workspace" "workspace_id=${TENANT_WORKSPACE_ID}"
      return 0
    fi

    sleep "$POLL_SECONDS"
    attempt=$((attempt + 1))
  done

  record_fail "Resolve PECS workspace" "Unable to find tenant workspace in /workspaces/me" "critical"
  return 1
}

pecs_read_checks() {
  local label_prefix="$1"

  auth_request "$PECS_TOKEN" "GET" "$PECS_BASE_URL/entities" --get --data-urlencode "workspace_id=$TENANT_WORKSPACE_ID"
  if [ "$LAST_STATUS" = "200" ]; then
    record_pass "${label_prefix} list entities" "$(response_summary "$LAST_BODY")"
  else
    record_fail "${label_prefix} list entities" "$(response_summary "$LAST_BODY")" "critical"
  fi

  auth_request "$PECS_TOKEN" "GET" "$PECS_BASE_URL/activity/feed" --get --data-urlencode "workspace_id=$TENANT_WORKSPACE_ID"
  if [ "$LAST_STATUS" = "200" ]; then
    record_pass "${label_prefix} activity feed" "$(response_summary "$LAST_BODY")"
  else
    record_fail "${label_prefix} activity feed" "$(response_summary "$LAST_BODY")" "non_critical"
  fi

  auth_request "$PECS_TOKEN" "GET" "$PECS_BASE_URL/storage/usage" --get --data-urlencode "workspace_id=$TENANT_WORKSPACE_ID"
  if [ "$LAST_STATUS" = "200" ]; then
    USAGE_CURRENT="$(jq -r '.storage_used_bytes // 0' "$LAST_BODY" 2>/dev/null || printf '0')"
    record_pass "${label_prefix} storage usage" "usage_bytes=${USAGE_CURRENT}"
  else
    record_fail "${label_prefix} storage usage" "$(response_summary "$LAST_BODY")" "critical"
  fi
}

create_folder_in_workspace() {
  local folder_name="$1"
  local step_label="$2"
  local severity="${3:-critical}"
  local expected_status="${4:-200}"

  auth_request "$PECS_TOKEN" "POST" "$PECS_BASE_URL/entities" \
    --get \
    --data-urlencode "name=$folder_name" \
    --data-urlencode "type=folder" \
    --data-urlencode "workspace_id=$TENANT_WORKSPACE_ID"

  if [ "$LAST_STATUS" != "$expected_status" ]; then
    record_fail "$step_label" "$(response_summary "$LAST_BODY")" "$severity"
    return 1
  fi

  if [ "$expected_status" != "200" ]; then
    record_pass "$step_label" "$(response_summary "$LAST_BODY")"
    return 0
  fi

  local created_id=""
  created_id="$(jq -r '.entity.id // empty' "$LAST_BODY" 2>/dev/null || true)"
  if [ -z "$created_id" ]; then
    record_fail "$step_label" "Folder create response missing entity id" "$severity"
    return 1
  fi

  ACTIVE_FOLDER_ID="$created_id"
  record_pass "$step_label" "entity_id=${ACTIVE_FOLDER_ID}"
  return 0
}

upload_file_to_workspace() {
  local file_path="$1"
  local step_label="$2"
  local severity="${3:-critical}"
  local expected_status="${4:-200}"

  auth_request "$PECS_TOKEN" "POST" "$PECS_BASE_URL/upload" \
    --get \
    --data-urlencode "workspace_id=$TENANT_WORKSPACE_ID" \
    -F "file=@$file_path;type=text/plain"

  if [ "$LAST_STATUS" != "$expected_status" ]; then
    record_fail "$step_label" "$(response_summary "$LAST_BODY")" "$severity"
    return 1
  fi

  record_pass "$step_label" "$(response_summary "$LAST_BODY")"
  return 0
}

update_tenant_status() {
  local status_value="$1"
  local step_label="$2"
  local reason_value="${3:-phase6f_validation}"

  local payload
  payload="$(jq -nc --arg status "$status_value" --arg reason "$reason_value" --arg message "phase6f lifecycle validation" '{status: $status, reason: $reason, message: $message}')"

  auth_request "$VANICORE_TOKEN" "PATCH" "$VANICORE_BASE_URL/tenants/$TENANT_ID/status" -H "Content-Type: application/json" -d "$payload"
  if [ "$LAST_STATUS" != "200" ]; then
    record_fail "$step_label" "$(response_summary "$LAST_BODY")" "critical"
    return 1
  fi

  local returned_status
  returned_status="$(jq -r '.status // empty' "$LAST_BODY" 2>/dev/null || true)"
  if [ "$(printf '%s' "$returned_status" | tr '[:upper:]' '[:lower:]')" != "$(printf '%s' "$status_value" | tr '[:upper:]' '[:lower:]')" ]; then
    record_fail "$step_label" "Unexpected tenant status returned: ${returned_status:-unknown}" "critical"
    return 1
  fi

  record_pass "$step_label" "status=${returned_status}"
  return 0
}

update_tenant_plan_quota() {
  local quota_bytes="$1"
  local step_label="$2"

  local payload
  payload="$(jq -nc --arg plan "$TENANT_PLAN" --argjson quota_bytes "$quota_bytes" '{plan: $plan, quota_bytes: $quota_bytes}')"

  auth_request "$VANICORE_TOKEN" "PATCH" "$VANICORE_BASE_URL/tenants/$TENANT_ID/plan" -H "Content-Type: application/json" -d "$payload"
  if [ "$LAST_STATUS" != "200" ]; then
    record_fail "$step_label" "$(response_summary "$LAST_BODY")" "critical"
    return 1
  fi

  local returned_quota
  returned_quota="$(jq -r '.quota_bytes // empty' "$LAST_BODY" 2>/dev/null || true)"
  if [ "$returned_quota" != "$quota_bytes" ]; then
    record_fail "$step_label" "Unexpected quota returned: ${returned_quota:-unknown}" "critical"
    return 1
  fi

  record_pass "$step_label" "quota_bytes=${returned_quota}"
  return 0
}

verify_write_blocked() {
  local step_label="$1"
  local expected_phrase="$2"

  if [ "$LAST_STATUS" != "403" ]; then
    record_fail "$step_label" "Expected HTTP 403 but got $LAST_STATUS" "critical"
    return 1
  fi

  local detail
  detail="$(jq -r '.detail // .message // ""' "$LAST_BODY" 2>/dev/null || true)"
  if [ -n "$expected_phrase" ] && ! printf '%s' "$detail" | grep -qi "$expected_phrase"; then
    record_fail "$step_label" "403 received but expected phrase not found. detail=$(short_text "$detail")" "critical"
    return 1
  fi

  record_pass "$step_label" "detail=$(short_text "$detail")"
  return 0
}

check_audit_events() {
  auth_request "$VANICORE_TOKEN" "GET" "$VANICORE_BASE_URL/audit"
  if [ "$LAST_STATUS" != "200" ]; then
    record_fail "Audit log check" "$(response_summary "$LAST_BODY")" "non_critical"
    return 1
  fi

  local required_actions=()
  required_actions+=("tenant_status_update_started")
  required_actions+=("tenant_status_update_success")
  required_actions+=("tenant_plan_update_started")
  required_actions+=("tenant_plan_update_success")

  local missing_actions=()
  local action=""
  for action in "${required_actions[@]}"; do
    if ! jq -e --arg action "$action" --arg tenant_id "$TENANT_ID" '.[] | select(.action == $action and .resource_id == $tenant_id)' "$LAST_BODY" >/dev/null 2>&1; then
      missing_actions+=("$action")
    fi
  done

  if [ "${#missing_actions[@]}" -gt 0 ]; then
    LAST_METHOD="GET"
    LAST_URL="$VANICORE_BASE_URL/audit"
    LAST_STATUS="200"
    record_fail "Audit log check" "Missing actions for tenant_id=$TENANT_ID: ${missing_actions[*]}" "non_critical"
    return 1
  fi

  record_pass "Audit log check" "Lifecycle audit actions found for tenant_id=$TENANT_ID"
  return 0
}

### Start
require_cmd "curl"
require_cmd "jq"
require_cmd "mktemp"

if [ "$CRITICAL_FAIL_COUNT" -gt 0 ]; then
  printf '\nSummary: pass=%s fail=%s skip=%s critical_fail=%s\n' "$PASS_COUNT" "$FAIL_COUNT" "$SKIP_COUNT" "$CRITICAL_FAIL_COUNT"
  exit 1
fi

VANICORE_TOKEN="$(login_and_capture_token "$VANICORE_BASE_URL" "$VANICORE_ADMIN_EMAIL" "$VANICORE_ADMIN_PASSWORD" "VaniCore admin" "critical")" || VANICORE_TOKEN=""
if [ -z "$VANICORE_TOKEN" ]; then
  printf '\nSummary: pass=%s fail=%s skip=%s critical_fail=%s\n' "$PASS_COUNT" "$FAIL_COUNT" "$SKIP_COUNT" "$CRITICAL_FAIL_COUNT"
  exit 1
fi

resolve_product_id
if [ "$CRITICAL_FAIL_COUNT" -gt 0 ]; then
  printf '\nSummary: pass=%s fail=%s skip=%s critical_fail=%s\n' "$PASS_COUNT" "$FAIL_COUNT" "$SKIP_COUNT" "$CRITICAL_FAIL_COUNT"
  exit 1
fi

create_validation_tenant
if [ "$CRITICAL_FAIL_COUNT" -gt 0 ]; then
  printf '\nSummary: pass=%s fail=%s skip=%s critical_fail=%s\n' "$PASS_COUNT" "$FAIL_COUNT" "$SKIP_COUNT" "$CRITICAL_FAIL_COUNT"
  exit 1
fi

poll_tenant_until_terminal
if [ "$CRITICAL_FAIL_COUNT" -gt 0 ]; then
  printf '\nSummary: pass=%s fail=%s skip=%s critical_fail=%s\n' "$PASS_COUNT" "$FAIL_COUNT" "$SKIP_COUNT" "$CRITICAL_FAIL_COUNT"
  exit 1
fi

PECS_TOKEN="$(login_and_capture_token "$PECS_BASE_URL" "$PECS_ADMIN_EMAIL" "$PECS_ADMIN_PASSWORD" "PECS admin" "critical")" || PECS_TOKEN=""
if [ -z "$PECS_TOKEN" ]; then
  printf '\nSummary: pass=%s fail=%s skip=%s critical_fail=%s\n' "$PASS_COUNT" "$FAIL_COUNT" "$SKIP_COUNT" "$CRITICAL_FAIL_COUNT"
  exit 1
fi

resolve_pecs_workspace_for_tenant
if [ "$CRITICAL_FAIL_COUNT" -gt 0 ]; then
  printf '\nSummary: pass=%s fail=%s skip=%s critical_fail=%s\n' "$PASS_COUNT" "$FAIL_COUNT" "$SKIP_COUNT" "$CRITICAL_FAIL_COUNT"
  exit 1
fi

# Step 4: verify baseline reads and writes while active
pecs_read_checks "Active state"
if [ "$CRITICAL_FAIL_COUNT" -gt 0 ]; then
  printf '\nSummary: pass=%s fail=%s skip=%s critical_fail=%s\n' "$PASS_COUNT" "$FAIL_COUNT" "$SKIP_COUNT" "$CRITICAL_FAIL_COUNT"
  exit 1
fi
USAGE_BEFORE="$USAGE_CURRENT"

create_folder_in_workspace "phase6f-active-folder-${RUN_ID}" "Active write check: create folder" "critical"

ACTIVE_UPLOAD_FILE="$TMP_DIR/phase6f-active-upload-${RUN_ID}.txt"
printf 'phase6f active upload %s\n' "$RUN_ID" > "$ACTIVE_UPLOAD_FILE"
upload_file_to_workspace "$ACTIVE_UPLOAD_FILE" "Active write check: upload file" "critical"

local_attempt=1
while [ "$local_attempt" -le "$MAX_USAGE_POLL_ATTEMPTS" ]; do
  auth_request "$PECS_TOKEN" "GET" "$PECS_BASE_URL/storage/usage" --get --data-urlencode "workspace_id=$TENANT_WORKSPACE_ID"
  if [ "$LAST_STATUS" = "200" ]; then
    USAGE_AFTER_ACTIVE_UPLOAD="$(jq -r '.storage_used_bytes // 0' "$LAST_BODY" 2>/dev/null || printf '0')"
    if [ "$USAGE_AFTER_ACTIVE_UPLOAD" -gt "$USAGE_BEFORE" ]; then
      record_pass "Active usage growth" "usage_before=${USAGE_BEFORE} usage_after=${USAGE_AFTER_ACTIVE_UPLOAD}"
      break
    fi
  fi
  sleep "$POLL_SECONDS"
  local_attempt=$((local_attempt + 1))
done
if [ "$USAGE_AFTER_ACTIVE_UPLOAD" -le "$USAGE_BEFORE" ]; then
  record_fail "Active usage growth" "Usage did not increase after upload (before=${USAGE_BEFORE}, after=${USAGE_AFTER_ACTIVE_UPLOAD})" "non_critical"
fi

# Step 5: suspend tenant and verify read-only enforcement
update_tenant_status "suspended" "Suspend tenant"

create_folder_in_workspace "phase6f-blocked-folder-${RUN_ID}" "Suspended write check: create folder" "critical" "403"
verify_write_blocked "Suspended write check: create folder detail" "read-only"

BLOCKED_UPLOAD_FILE="$TMP_DIR/phase6f-blocked-upload-${RUN_ID}.txt"
printf 'phase6f suspended upload %s\n' "$RUN_ID" > "$BLOCKED_UPLOAD_FILE"
upload_file_to_workspace "$BLOCKED_UPLOAD_FILE" "Suspended write check: upload blocked" "critical" "403"
verify_write_blocked "Suspended write check: upload blocked detail" "read-only"

pecs_read_checks "Suspended read check"

# Step 6: reactivate and verify writes recover
update_tenant_status "active" "Reactivate tenant"
create_folder_in_workspace "phase6f-reactivated-folder-${RUN_ID}" "Reactivated write check: create folder" "critical"

# Step 7: set low quota and verify upload blocked by quota
pecs_read_checks "Quota baseline"
USAGE_CURRENT="$USAGE_CURRENT"
if [ "$USAGE_CURRENT" -le 1 ]; then
  EXTRA_UPLOAD_FILE="$TMP_DIR/phase6f-quota-prep-${RUN_ID}.txt"
  printf 'phase6f quota prep upload %s %s\n' "$RUN_ID" "xxxxxxxxxxxxxxxxxxxxxxxxxxxx" > "$EXTRA_UPLOAD_FILE"
  upload_file_to_workspace "$EXTRA_UPLOAD_FILE" "Quota setup: ensure non-zero usage" "critical"
  pecs_read_checks "Quota baseline refresh"
fi

if [ "$USAGE_CURRENT" -le 1 ]; then
  record_skip "Low quota update" "Usage is too small to validate quota-exceeded flow reliably"
else
  LOW_QUOTA_BYTES=$((USAGE_CURRENT - 1))
  if [ "$LOW_QUOTA_BYTES" -lt 1 ]; then
    LOW_QUOTA_BYTES=1
  fi

  update_tenant_plan_quota "$LOW_QUOTA_BYTES" "Set low quota"

  QUOTA_BLOCK_UPLOAD_FILE="$TMP_DIR/phase6f-quota-block-upload-${RUN_ID}.txt"
  printf 'phase6f quota block upload %s\n' "$RUN_ID" > "$QUOTA_BLOCK_UPLOAD_FILE"
  upload_file_to_workspace "$QUOTA_BLOCK_UPLOAD_FILE" "Quota exceeded check: upload blocked" "critical" "403"
  verify_write_blocked "Quota exceeded check: upload blocked detail" "quota exceeded"

  RESTORED_QUOTA_BYTES=$((USAGE_CURRENT + 1048576))
  update_tenant_plan_quota "$RESTORED_QUOTA_BYTES" "Restore quota"

  POST_RESTORE_UPLOAD_FILE="$TMP_DIR/phase6f-post-restore-upload-${RUN_ID}.txt"
  printf 'phase6f post restore upload %s\n' "$RUN_ID" > "$POST_RESTORE_UPLOAD_FILE"
  upload_file_to_workspace "$POST_RESTORE_UPLOAD_FILE" "Restored quota check: upload works" "critical"
fi

# Step 8: audit logs
check_audit_events

printf '\nSummary: pass=%s fail=%s skip=%s critical_fail=%s\n' "$PASS_COUNT" "$FAIL_COUNT" "$SKIP_COUNT" "$CRITICAL_FAIL_COUNT"
printf 'Tenant under test: %s (slug=%s)\n' "$TENANT_ID" "$TENANT_SLUG"

if [ "$CRITICAL_FAIL_COUNT" -gt 0 ]; then
  exit 1
fi

exit 0
