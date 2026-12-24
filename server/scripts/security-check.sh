#!/usr/bin/env bash
# Güvenlik kontrolü: sunucu çalışırken (node server.js) çalıştırın.
#   ./scripts/security-check.sh
# Beklenen: beş satırın hepsi ✅
#
# 401 = kimliğini bilmiyorum (token yok/geçersiz), 403 = kim olduğunu biliyorum ama yetkin yok.
API="${API:-http://localhost:5001/api}"
EMAIL="guvenlik-testi-$(date +%s)@test.com"

FAILED=0
status() { curl -s -o /dev/null -w "%{http_code}" "$@"; }
admin_body() { echo "{\"email\":\"saldirgan-$1-$EMAIL\",\"password\":\"Test1234!\",\"role\":\"admin\",\"first_name\":\"X\",\"last_name\":\"Y\"}"; }

# 1) Token olmadan admin kaydı: 401 (kimlik yok)
code=$(status -X POST "$API/auth/register" -H "Content-Type: application/json" -d "$(admin_body anonim)")
[ "$code" = "401" ] && echo "✅ Token olmadan admin kaydı reddedildi ($code)" || { FAILED=1; echo "❌ Admin kaydı reddedilmedi! (HTTP $code)"; }

# 2) Hasta kaydı herkese açık olmalı
code=$(status -X POST "$API/auth/register" -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"Test1234!\",\"role\":\"patient\",\"first_name\":\"Test\",\"last_name\":\"Hasta\"}")
[ "$code" = "201" ] && echo "✅ Hasta kaydı çalışıyor ($code)" || { FAILED=1; echo "❌ Hasta kaydı başarısız (HTTP $code)"; }

token=$(curl -s -X POST "$API/auth/login" -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"Test1234!\"}" | python3 -c "import sys,json; print(json.load(sys.stdin).get('token',''))")

# 3) Hasta token'ı ile admin kaydı: 403 (kimlik var, yetki yok)
code=$(status -X POST "$API/auth/register" -H "Content-Type: application/json" -H "Authorization: Bearer $token" -d "$(admin_body hasta)")
[ "$code" = "403" ] && echo "✅ Hasta, kendine admin hesabı açamıyor ($code)" || { FAILED=1; echo "❌ Hasta admin hesabı açabildi! (HTTP $code)"; }

# 4) Hasta, başka birinin TC'si ile kayıt arayamamalı
code=$(status "$API/patients/search?tc=22222222222" -H "Authorization: Bearer $token")
[ "$code" = "403" ] && echo "✅ Hasta, başka hastanın kaydını göremiyor ($code)" || { FAILED=1; echo "❌ Hasta başka hastanın kaydına erişti! (HTTP $code)"; }

# 5) Hasta, hasta id'si ile de başka birinin profiline erişememeli
code=$(status "$API/patients/1" -H "Authorization: Bearer $token")
[ "$code" = "403" ] && echo "✅ Hasta, id ile başka hastanın profilini göremiyor ($code)" || { FAILED=1; echo "❌ Hasta id ile başka hastanın profiline erişti! (HTTP $code)"; }

exit $FAILED
