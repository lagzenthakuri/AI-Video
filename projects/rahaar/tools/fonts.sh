#!/bin/sh
# Font subsets from Google Fonts (all OFL), downloaded once into film/fonts/.
HERE=$(cd "$(dirname "$0")/.." && pwd)
F="$HERE/film/fonts"; mkdir -p "$F"
UA="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36"
font() {
  [ -s "$F/$2" ] && return 0
  url=$(curl -fsS -A "$UA" "https://fonts.googleapis.com/css2?$1" | grep -o 'https://[^)]*' | head -1)
  curl -fsS -o "$F/$2" "$url"
}
q() { python3 -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "$1"; }
LAT='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,;:-–—/·×+&!?()|'"'"'’"“”@# '
JP='ドンッシャキーンピタバカパラザワゴ'
font "family=Noto+Serif:wght@900&text=$(q "$LAT")" serif900.woff2
font "family=Noto+Sans:wght@900&text=$(q "$LAT")" sans900.woff2
font "family=Dela+Gothic+One&text=$(q "$JP")" dela.woff2
font "family=Barlow+Condensed:ital,wght@1,800&text=$(q "$LAT")" barlow.woff2
font "family=Barlow+Condensed:wght@600&text=$(q "$LAT")" barlow600.woff2
ls -la "$F"
