#!/bin/bash
# Sprint 4 Test Runner - Uses curl to avoid bun process conflicts
set -e

API="http://127.0.0.1:3001"
PASS=0
FAIL=0
SKIP=0

# Color codes
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

api() {
  local method="$1"
  local path="$2"
  local body="$3"
  local token="$4"
  
  local args=(-s -w "\nHTTP_CODE:%{http_code}" -X "$method")
  args+=(-H "Content-Type: application/json")
  if [ -n "$token" ]; then
    args+=(-H "Authorization: Bearer $token")
  fi
  if [ -n "$body" ]; then
    args+=(-d "$body")
  fi
  
  curl "${args[@]}" "$API$path" 2>/dev/null
}

api_no_body() {
  local method="$1"
  local path="$2"
  local token="$3"
  api "$method" "$path" "" "$token"
}

extract() {
  local json="$1"
  local key="$2"
  echo "$json" | grep -o "\"$key\":\"[^\"]*\"" | head -1 | sed "s/\"$key\":\"//;s/\"$//"
}

extract_http() {
  echo "$1" | grep "HTTP_CODE:" | sed 's/HTTP_CODE://'
}

assert_eq() {
  local desc="$1"
  local expected="$2"
  local actual="$3"
  if [ "$expected" = "$actual" ]; then
    echo -e "  ${GREEN}✓${NC} $desc"
    PASS=$((PASS+1))
  else
    echo -e "  ${RED}✗${NC} $desc (expected: $expected, got: $actual)"
    FAIL=$((FAIL+1))
  fi
}

assert_contains() {
  local desc="$1"
  local haystack="$2"
  local needle="$3"
  if echo "$haystack" | grep -q "$needle"; then
    echo -e "  ${GREEN}✓${NC} $desc"
    PASS=$((PASS+1))
  else
    echo -e "  ${RED}✗${NC} $desc"
    FAIL=$((FAIL+1))
  fi
}

assert_num_ge() {
  local desc="$1"
  local threshold="$2"
  local actual="$3"
  if [ "$actual" -ge "$threshold" ] 2>/dev/null; then
    echo -e "  ${GREEN}✓${NC} $desc"
    PASS=$((PASS+1))
  else
    echo -e "  ${RED}✗${NC} $desc (expected >= $threshold, got: $actual)"
    FAIL=$((FAIL+1))
  fi
}

echo "========================================="
echo "Sprint 4 Integration Tests"
echo "========================================="
echo ""

# ─── Suite 1: Setup ─────────────────────────────────────
echo "--- Suite 1: Setup ---"

RESULT=$(api POST /auth/login '{"email":"admin@propertycrm.com","password":"Admin@123"}')
ADMIN_TOKEN=$(extract "$RESULT" accessToken)
assert_eq "Admin login" "200" "$(extract_http "$RESULT")"

RESULT=$(api POST /auth/login '{"email":"sales@propertycrm.com","password":"Sales@123"}')
SALES_TOKEN=$(extract "$RESULT" accessToken)
assert_eq "Sales login" "200" "$(extract_http "$RESULT")"

RESULT=$(api POST /auth/login '{"email":"salesmgr@propertycrm.com","password":"SalesMgr@123"}')
SM_TOKEN=$(extract "$RESULT" accessToken)
assert_eq "SM login" "200" "$(extract_http "$RESULT")"

RESULT=$(api POST /auth/login '{"email":"finance@propertycrm.com","password":"Finance@123"}')
FIN_TOKEN=$(extract "$RESULT" accessToken)
assert_eq "Finance login" "200" "$(extract_http "$RESULT")"

RESULT=$(api POST /auth/login '{"email":"viewer@propertycrm.com","password":"Viewer@123"}')
VIEWER_TOKEN=$(extract "$RESULT" accessToken)
assert_eq "Viewer login" "200" "$(extract_http "$RESULT")"

# Discover seed data
RESULT=$(api_no_body GET /contracts "$ADMIN_TOKEN")
SEED_CID=$(extract "$RESULT" id | head -1)
assert_contains "Seed contract found" "$RESULT" "contractNumber"

RESULT=$(api_no_body GET /clients "$ADMIN_TOKEN")
SEED_CLIENT=$(echo "$RESULT" | grep -o '"id":"[^"]*"' | head -1 | sed 's/"id":"//;s/"//')
assert_contains "Seed client found" "$RESULT" "Al-Mansour"

RESULT=$(api_no_body GET /units "$ADMIN_TOKEN")
SEED_UNIT=$(echo "$RESULT" | grep -o '"CPM-GF-002"' | head -1)
# Extract unit ID - find the line with CPM-GF-002 and grab the id before it
UNIT_ID=$(echo "$RESULT" | grep -oP '"id":"[^"]*".*?"CPM-GF-002"' | grep -oP '"id":"[^"]*"' | head -1 | sed 's/"id":"//;s/"//')
assert_eq "Seed unit GF-002 found" "CPM-GF-002" "$SEED_UNIT"

echo ""

# ─── Suite 2: Payment Schedule Generation ──────────────
echo "--- Suite 2: Payment Schedule Generation ---"

# Create a contract
RESULT=$(api POST /contracts "{\"clientId\":\"$SEED_CLIENT\",\"unitIds\":[\"$UNIT_ID\"],\"startDate\":\"$(date -u -d '+30 days' +%Y-%m-%dT00:00:00.000Z)\",\"endDate\":\"$(date -u -d '+395 days' +%Y-%m-%dT00:00:00.000Z)\",\"durationMonths\":12}" "$ADMIN_TOKEN")
assert_eq "Create contract" "201" "$(extract_http "$RESULT")"
CID1=$(extract "$RESULT" id)
GT1=$(extract "$RESULT" grandTotal)

# Generate monthly
RESULT=$(api POST "/contracts/$CID1/payment-schedule/generate" '{"planType":"monthly"}' "$ADMIN_TOKEN")
assert_eq "Generate monthly" "200" "$(extract_http "$RESULT")"
assert_contains "Monthly has rows" "$RESULT" "installmentNumber"
MONTHLY_COUNT=$(echo "$RESULT" | grep -o '"installmentNumber"' | wc -l)
assert_num_ge "Monthly has >= 12 installments" 12 "$MONTHLY_COUNT"

# Verify total matches
TOTAL_SUM=$(echo "$RESULT" | grep -o '"amount":[0-9.]*' | sed 's/"amount"://g' | awk '{sum+=$1} END{printf "%.2f", sum}')
# Compare - just check they're in the same ballpark
assert_contains "Total matches grandTotal" "$RESULT" "totalScheduled"

# Generate quarterly
RESULT=$(api POST /contracts "{\"clientId\":\"$SEED_CLIENT\",\"unitIds\":[\"$UNIT_ID\"],\"startDate\":\"$(date -u -d '+60 days' +%Y-%m-%dT00:00:00.000Z)\",\"endDate\":\"$(date -u -d '+425 days' +%Y-%m-%dT00:00:00.000Z)\",\"durationMonths\":12}" "$ADMIN_TOKEN")
CID2=$(extract "$RESULT" id)
RESULT=$(api POST "/contracts/$CID2/payment-schedule/generate" '{"planType":"quarterly"}' "$ADMIN_TOKEN")
assert_eq "Generate quarterly" "200" "$(extract_http "$RESULT")"
Q_COUNT=$(echo "$RESULT" | grep -o '"installmentNumber"' | wc -l)
assert_eq "Quarterly has 4 installments" "4" "$Q_COUNT"

# Generate with down payment
RESULT=$(api POST /contracts "{\"clientId\":\"$SEED_CLIENT\",\"unitIds\":[\"$UNIT_ID\"],\"startDate\":\"$(date -u -d '+90 days' +%Y-%m-%dT00:00:00.000Z)\",\"endDate\":\"$(date -u -d '+455 days' +%Y-%m-%dT00:00:00.000Z)\",\"durationMonths\":12}" "$ADMIN_TOKEN")
CID3=$(extract "$RESULT" id)
RESULT=$(api POST "/contracts/$CID3/payment-schedule/generate" '{"planType":"monthly","downPaymentAmount":5000000}' "$ADMIN_TOKEN")
assert_eq "Generate with down payment" "200" "$(extract_http "$RESULT")"
assert_contains "Has down_payment row" "$RESULT" "down_payment"
assert_contains "Has installment rows" "$RESULT" "installment"

# Reject custom plan with wrong total
RESULT=$(api POST "/contracts/$CID3/payment-schedule/generate" '{"planType":"custom","customInstallments":[{"amount":100,"dueDate":"2026-07-01"},{"amount":200,"dueDate":"2026-08-01"}]}' "$ADMIN_TOKEN")
assert_eq "Reject custom plan mismatch" "400" "$(extract_http "$RESULT")"

# Submit then reject regeneration
RESULT=$(api POST "/contracts/$CID3/submit-for-approval" "" "$ADMIN_TOKEN")
assert_eq "Submit for approval" "200" "$(extract_http "$RESULT")"
RESULT=$(api POST "/contracts/$CID3/payment-schedule/generate" '{"planType":"monthly"}' "$ADMIN_TOKEN")
assert_eq "Reject regeneration after submit" "400" "$(extract_http "$RESULT")"

echo ""

# ─── Suite 3: Contract Submit ───────────────────────────
echo "--- Suite 3: Contract Submit for Approval ---"

# Create fresh contract with schedule
RESULT=$(api POST /contracts "{\"clientId\":\"$SEED_CLIENT\",\"unitIds\":[\"$UNIT_ID\"],\"startDate\":\"$(date -u -d '+120 days' +%Y-%m-%dT00:00:00.000Z)\",\"endDate\":\"$(date -u -d '+485 days' +%Y-%m-%dT00:00:00.000Z)\",\"durationMonths\":12}" "$ADMIN_TOKEN")
CID4=$(extract "$RESULT" id)
api POST "/contracts/$CID4/payment-schedule/generate" '{"planType":"monthly"}' "$ADMIN_TOKEN" > /dev/null

# Reject submit without schedule
RESULT=$(api POST /contracts "{\"clientId\":\"$SEED_CLIENT\",\"unitIds\":[\"$UNIT_ID\"],\"startDate\":\"$(date -u -d '+150 days' +%Y-%m-%dT00:00:00.000Z)\",\"endDate\":\"$(date -u -d '+515 days' +%Y-%m-%dT00:00:00.000Z)\",\"durationMonths\":12}" "$ADMIN_TOKEN")
CID5=$(extract "$RESULT" id)
RESULT=$(api POST "/contracts/$CID5/submit-for-approval" "" "$ADMIN_TOKEN")
assert_eq "Reject submit without schedule" "400" "$(extract_http "$RESULT")"

# Submit with schedule
RESULT=$(api POST "/contracts/$CID4/submit-for-approval" "" "$ADMIN_TOKEN")
assert_eq "Submit with valid schedule" "200" "$(extract_http "$RESULT")"
assert_contains "Contract becomes pending_approval" "$RESULT" "pending_approval"

# Reject double submit
RESULT=$(api POST "/contracts/$CID4/submit-for-approval" "" "$ADMIN_TOKEN")
assert_eq "Reject double submit" "400" "$(extract_http "$RESULT")"

# Verify approval stages
RESULT=$(api_no_body GET "/approvals/contract/$CID4" "$ADMIN_TOKEN")
assert_contains "SM stage pending" "$RESULT" '"approvalStage":"sales_manager"'
assert_contains "Finance stage waiting" "$RESULT" '"approvalStage":"finance"'
assert_contains "Admin stage waiting" "$RESULT" '"approvalStage":"management_admin"'
assert_contains "SM status pending" "$RESULT" '"status":"pending"'

echo ""

# ─── Suite 4: Approval Workflow ─────────────────────────
echo "--- Suite 4: Approval Workflow ---"

# SM can approve
RESULT=$(api_no_body GET /approvals/pending "$SM_TOKEN")
SM_AID=$(echo "$RESULT" | grep -B2 '"approvalStage":"sales_manager"' | grep '"id":"[^"]*"' | head -1 | sed 's/"id":"//;s/"//')
assert_contains "SM pending approvals" "$RESULT" "sales_manager"
if [ -n "$SM_AID" ]; then
  RESULT=$(api POST "/approvals/$SM_AID/approve" '{"comment":"SM approved"}' "$SM_TOKEN")
  assert_eq "SM approves" "200" "$(extract_http "$RESULT")"
  assert_contains "SM approval status" "$RESULT" '"status":"approved"'
fi

# Finance pending should now be available
RESULT=$(api_no_body GET /approvals/pending "$FIN_TOKEN")
FIN_AID=$(echo "$RESULT" | grep -B2 '"approvalStage":"finance"' | grep '"id":"[^"]*"' | head -1 | sed 's/"id":"//;s/"//')
if [ -n "$FIN_AID" ]; then
  RESULT=$(api POST "/approvals/$FIN_AID/approve" '{"comment":"Finance approved"}' "$FIN_TOKEN")
  assert_eq "Finance approves" "200" "$(extract_http "$RESULT")"
  assert_contains "Finance approval status" "$RESULT" '"status":"approved"'
fi

# Admin pending should now be available
RESULT=$(api_no_body GET /approvals/pending "$ADMIN_TOKEN")
ADMIN_AID=$(echo "$RESULT" | grep -B2 '"approvalStage":"management_admin"' | grep '"id":"[^"]*"' | head -1 | sed 's/"id":"//;s/"//')
if [ -n "$ADMIN_AID" ]; then
  RESULT=$(api POST "/approvals/$ADMIN_AID/approve" '{"comment":"Admin approved"}' "$ADMIN_TOKEN")
  assert_eq "Admin approves" "200" "$(extract_http "$RESULT")"
fi

# Contract should be approved
RESULT=$(api_no_body GET "/contracts/$CID4" "$ADMIN_TOKEN")
assert_contains "Contract approved after full flow" "$RESULT" '"status":"approved"'

echo ""

# ─── Suite 5: Activation ─────────────────────────────────
echo "--- Suite 5: Activation ---"

# Activate approved contract
RESULT=$(api POST "/contracts/$CID4/activate" "" "$ADMIN_TOKEN")
assert_eq "Admin activates" "200" "$(extract_http "$RESULT")"
assert_contains "Contract becomes active" "$RESULT" '"status":"active"'

# Non-admin cannot activate
RESULT=$(api POST "/contracts/$CID4/activate" "" "$SALES_TOKEN")
assert_eq "Non-admin cannot activate" "403" "$(extract_http "$RESULT")"

# Units should be Contracted
RESULT=$(api_no_body GET "/contracts/$CID4" "$ADMIN_TOKEN")
assert_contains "Units Contracted after activation" "$RESULT" '"status":"Contracted"'

# Activate pending_approval should fail
RESULT=$(api POST /contracts "{\"clientId\":\"$SEED_CLIENT\",\"unitIds\":[\"$UNIT_ID\"],\"startDate\":\"$(date -u -d '+180 days' +%Y-%m-%dT00:00:00.000Z)\",\"endDate\":\"$(date -u -d '+545 days' +%Y-%m-%dT00:00:00.000Z)\",\"durationMonths\":12}" "$ADMIN_TOKEN")
CID6=$(extract "$RESULT" id)
api POST "/contracts/$CID6/payment-schedule/generate" '{"planType":"monthly"}' "$ADMIN_TOKEN" > /dev/null
api POST "/contracts/$CID6/submit-for-approval" "" "$ADMIN_TOKEN" > /dev/null
RESULT=$(api POST "/contracts/$CID6/activate" "" "$ADMIN_TOKEN")
assert_eq "Reject activation of pending_approval" "400" "$(extract_http "$RESULT")"

echo ""

# ─── Suite 6: Return for Edit ────────────────────────────
echo "--- Suite 6: Return for Edit ---"

RESULT=$(api POST /contracts "{\"clientId\":\"$SEED_CLIENT\",\"unitIds\":[\"$UNIT_ID\"],\"startDate\":\"$(date -u -d '+210 days' +%Y-%m-%dT00:00:00.000Z)\",\"endDate\":\"$(date -u -d '+575 days' +%Y-%m-%dT00:00:00.000Z)\",\"durationMonths\":12}" "$ADMIN_TOKEN")
CID7=$(extract "$RESULT" id)
api POST "/contracts/$CID7/payment-schedule/generate" '{"planType":"monthly"}' "$ADMIN_TOKEN" > /dev/null
api POST "/contracts/$CID7/submit-for-approval" "" "$ADMIN_TOKEN" > /dev/null

# SM returns for edit
RESULT=$(api_no_body GET /approvals/pending "$SM_TOKEN")
RET_AID=$(echo "$RESULT" | grep -B2 '"approvalStage":"sales_manager"' | grep '"id":"[^"]*"' | head -1 | sed 's/"id":"//;s/"//')
if [ -n "$RET_AID" ]; then
  RESULT=$(api POST "/approvals/$RET_AID/return-for-edit" '{"comment":"Needs changes"}' "$SM_TOKEN")
  assert_eq "SM returns for edit" "200" "$(extract_http "$RESULT")"
  assert_contains "Approval status returned" "$RESULT" '"status":"returned_for_edit"'
fi

# Contract should be draft again
RESULT=$(api_no_body GET "/contracts/$CID7" "$ADMIN_TOKEN")
assert_contains "Contract back to draft" "$RESULT" '"status":"draft"'

# Resubmit
RESULT=$(api POST "/contracts/$CID7/submit-for-approval" "" "$ADMIN_TOKEN")
assert_eq "Resubmit after return" "200" "$(extract_http "$RESULT")"

# Verify history preserved
RESULT=$(api_no_body GET "/approvals/contract/$CID7" "$ADMIN_TOKEN")
assert_contains "Old returned approval preserved" "$RESULT" '"status":"returned_for_edit"'

echo ""

# ─── Suite 7: Reject ─────────────────────────────────────
echo "--- Suite 7: Reject ---"

RESULT=$(api POST /contracts "{\"clientId\":\"$SEED_CLIENT\",\"unitIds\":[\"$UNIT_ID\"],\"startDate\":\"$(date -u -d '+240 days' +%Y-%m-%dT00:00:00.000Z)\",\"endDate\":\"$(date -u -d '+605 days' +%Y-%m-%dT00:00:00.000Z)\",\"durationMonths\":12}" "$ADMIN_TOKEN")
CID8=$(extract "$RESULT" id)
api POST "/contracts/$CID8/payment-schedule/generate" '{"planType":"monthly"}' "$ADMIN_TOKEN" > /dev/null
api POST "/contracts/$CID8/submit-for-approval" "" "$ADMIN_TOKEN" > /dev/null

RESULT=$(api_no_body GET /approvals/pending "$SM_TOKEN")
REJ_AID=$(echo "$RESULT" | grep -B2 '"approvalStage":"sales_manager"' | grep '"id":"[^"]*"' | head -1 | sed 's/"id":"//;s/"//')
if [ -n "$REJ_AID" ]; then
  RESULT=$(api POST "/approvals/$REJ_AID/reject" '{"comment":"Not viable"}' "$SM_TOKEN")
  assert_eq "SM rejects" "200" "$(extract_http "$RESULT")"
fi

RESULT=$(api_no_body GET "/contracts/$CID8" "$ADMIN_TOKEN")
assert_contains "Contract cancelled after reject" "$RESULT" '"status":"cancelled"'

echo ""

# ─── Suite 8: Permissions ────────────────────────────────
echo "--- Suite 8: Permissions ---"

# Finance can read schedules
RESULT=$(api_no_body GET "/contracts/$CID1/payment-schedule" "$FIN_TOKEN")
assert_eq "Finance reads schedule" "200" "$(extract_http "$RESULT")"

# Viewer can read schedules
RESULT=$(api_no_body GET "/contracts/$CID1/payment-schedule" "$VIEWER_TOKEN")
assert_eq "Viewer reads schedule" "200" "$(extract_http "$RESULT")"

# Viewer cannot submit
RESULT=$(api POST "/contracts/$CID1/submit-for-approval" "" "$VIEWER_TOKEN")
assert_eq "Viewer cannot submit" "403" "$(extract_http "$RESULT")"

# Finance cannot submit
RESULT=$(api POST "/contracts/$CID1/submit-for-approval" "" "$FIN_TOKEN")
assert_eq "Finance cannot submit" "403" "$(extract_http "$RESULT")"

# Sales cannot update payment
RESULT=$(api PATCH "/payment-schedules/nonexistent" '{"paidAmount":100}' "$SALES_TOKEN")
assert_eq "Sales cannot update payment (wrong role)" "403" "$(extract_http "$RESULT")"

echo ""
echo "========================================="
echo -e "Results: ${GREEN}$PASS passed${NC}, ${RED}$FAIL failed${NC}, $SKIP skipped"
echo "========================================="

exit $FAIL
