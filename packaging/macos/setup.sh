#!/bin/bash
# La chochonade — installation et démarrage (appelé par l'app, jamais à la main).
#   prepare : installe dans Applications, retrouve données et réglages, sauvegarde
#   serve   : démarre le serveur local
# Rien n'est supprimé chez Marion : les anciennes versions sont rangées à part.
set -uo pipefail
export PATH="/usr/bin:/bin:/usr/sbin:/sbin"

BUNDLE="${EONORA_BUNDLE:?}"
RES="$BUNDLE/Contents/Resources"
ARCH="${EONORA_ARCH:-$(uname -m)}"
PORT="${MARION_PORT:-5003}"
APPS="${EONORA_APPS_DIR:-/Applications}"
TITLE="La chochonade"
NAME="Eonora Tech OS" # ancien nom : les dossiers de données et de réglages le gardent
BUILD="$(cat "$RES/build-id")"

SUPPORT="$HOME/Library/Application Support/$NAME"
LEGACY_SUPPORT="$HOME/Library/Application Support/Marion Web OS"
OLD="$SUPPORT/anciennes-versions"
FILES="$SUPPORT/portal-files"
CODE="$SUPPORT/runtime/$BUILD"
LOG="$SUPPORT/logs/installation.log"
DATA_RECORD="$SUPPORT/data-path.txt"
PORTAL_DIRS="portal_uploads portal_deliverables portal_documents"

mkdir -p "$SUPPORT/logs" "$FILES" || exit 1
exec 2>>"$LOG"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" >>"$LOG"; }
fail() { log "ERREUR: $1"; printf '%s\n' "$1" >"$SUPPORT/last-error.txt"; exit 1; }
notice() { printf '%s\n' "$1" >>"$SUPPORT/notice.txt"; }

has_data() {
    [ -d "$1" ] || return 1
    [ -f "$1/marion.db" ] && return 0
    local d
    for d in "1. En cours" "2. Maintenances" "2. Archives" "3. Terminés" "4. Prospects" "5. Archivés"; do
        [ -d "$1/$d" ] && return 0
    done
    return 1
}

# Ancienne installation « dossier » (code téléchargé + icône sur le Bureau).
old_project_dir() {
    local c marker="$HOME/Desktop/$NAME.app/Contents/Resources/project_path"
    if [ -f "$marker" ]; then
        c="$(tr -d '\r' <"$marker" | head -1)"
        [ -f "$c/franck_server.py" ] && { echo "$c"; return 0; }
    fi
    for c in "$HOME/Desktop/Marion Web OS" "$HOME/Desktop/$NAME" "$HOME/Desktop/Marion-Web-OS-v2" \
             "$HOME/Desktop/Marion-Web-OS-v2-main" "$HOME/Downloads/Marion-Web-OS-v2-main"; do
        [ -f "$c/franck_server.py" ] && { echo "$c"; return 0; }
    done
    return 1
}

# Les fichiers du portail vivaient DANS l'ancienne app : on les copie avant de la ranger.
import_portal_files() {
    local d
    for d in $PORTAL_DIRS; do
        [ -d "$1/static/$d" ] || continue
        mkdir -p "$FILES/$d"
        rsync -a --ignore-existing "$1/static/$d/" "$FILES/$d/" || fail "Impossible de copier les anciens fichiers du portail client. Rien n'a été modifié. Contacte Johan."
        log "Fichiers portail importés depuis $1/static/$d"
    done
}

set_aside() {
    [ -e "$1" ] || return 0
    mkdir -p "$OLD"
    local to
    to="$OLD/$(date +%Y%m%d-%H%M%S)-$2"
    mv "$1" "$to" && log "Ancienne version rangée : $1 -> $to"
}

# Vrai si l'app déjà installée est intacte et au moins aussi récente que celle-ci.
installed_is_current() {
    local other
    other="$(cat "$1/Contents/Resources/build-id" 2>/dev/null)"
    [ -n "$other" ] || return 1
    [ "$(printf '%s\n%s\n' "$BUILD" "$other" | sort -V | tail -1)" = "$other" ] || return 1
    codesign --verify --deep --strict "$1"
}

# Processus de l'app installée (lancée depuis Applications ou l'icône du Bureau).
running_app() {
    ps -axww -o pid=,command= | while read -r pid cmd; do
        case "$cmd" in
            "$1/Contents/MacOS/"*|"$HOME/Desktop/$TITLE.app/Contents/MacOS/"*) echo "$pid" ;;
        esac
    done
}

# On quitte l'ancienne app avant de la remplacer, sinon elle reste ouverte à l'écran.
quit_running_app() {
    local pid
    for pid in $(running_app "$1"); do log "Fermeture de l'ancienne app ($pid)"; kill "$pid"; done
    for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
        [ -z "$(running_app "$1")" ] && return 0
        sleep 0.5
    done
    fail "L'ancienne version est encore ouverte. Quitte-la avec Cmd+Q, puis recommence."
}

# Un disque d'installation resté branché réinstallerait sa version à chaque ouverture.
eject_installers() {
    local v
    for v in "${EONORA_VOLUMES_DIR:-/Volumes}/$TITLE"*; do
        [ -d "$v/$TITLE.app" ] || continue
        for _ in 1 2 3 4 5; do
            hdiutil detach "$v" >/dev/null && { log "Disque d'installation éjecté : $v"; break; }
            sleep 2
        done
    done
}

import_config() {
    local f
    for f in .env.local MARION-env.local env.local .env; do
        [ -f "$SUPPORT/$f" ] && return 0
    done
    for f in "$LEGACY_SUPPORT/.env.local" "$LEGACY_SUPPORT/MARION-env.local" "$LEGACY_SUPPORT/env.local" "$LEGACY_SUPPORT/.env" \
             ${1:+"$1/.env.local"} ${1:+"$1/.env"}; do
        if [ -f "$f" ]; then
            install -m 600 "$f" "$SUPPORT/.env.local" && log "Réglages importés depuis $f"
            return 0
        fi
    done
    log "Aucun ancien réglage trouvé"
}

configured_data_path() {
    local f v
    for f in .env.local MARION-env.local env.local .env; do
        [ -f "$SUPPORT/$f" ] || continue
        v="$(sed -n 's/^DATA_PATH=//p' "$SUPPORT/$f" | tail -1 | tr -d "\"'\r")"
        [ -n "$v" ] && { echo "${v/#\~/$HOME}"; return 0; }
    done
    return 1
}

choose_data_dir() {
    local c recorded=""
    c="$(configured_data_path || true)"
    if [ -n "$c" ]; then
        [ -d "$c" ] && { echo "$c"; return 0; }
        log "DATA_PATH ignoré, dossier absent sur ce Mac : $c"
    fi
    [ -f "$DATA_RECORD" ] && recorded="$(cat "$DATA_RECORD")"
    if [ -n "$recorded" ]; then
        [ -d "$recorded" ] && { echo "$recorded"; return 0; }
        return 2
    fi
    for c in "$HOME/Desktop/$NAME Database" "$HOME/Desktop/Marion Web OS Database" \
             "$SUPPORT/Data" "$LEGACY_SUPPORT/Data" \
             "$HOME/Library/Mobile Documents/com~apple~CloudDocs/Desktop/$NAME Database" \
             "$HOME/Library/Mobile Documents/com~apple~CloudDocs/Desktop/Marion Web OS Database"; do
        has_data "$c" && { echo "$c"; return 0; }
    done
    return 1
}

prepare() {
    rm -f "$SUPPORT/last-error.txt"
    log "=== prepare $BUILD arch=$ARCH bundle=$BUNDLE"

    # Sans accès au Bureau, l'app croirait qu'il n'y a aucun client : on s'arrête.
    if [ -d "$HOME/Desktop" ] && ! ls "$HOME/Desktop" >/dev/null; then
        fail "La chochonade n'a pas l'autorisation de lire ton Bureau, où se trouvent tes clients.

Ouvre Réglages Système > Confidentialité et sécurité > Fichiers et dossiers, active « Bureau » pour La chochonade, puis rouvre l'application."
    fi

    local project
    project="$(old_project_dir || true)"
    [ -n "$project" ] && log "Ancien dossier projet : $project"

    # 1. Installer dans Applications si l'app est lancée depuis le disque téléchargé.
    case "$BUNDLE" in
        "$APPS"/*|"$HOME/Applications"/*) ;;
        *)
            [ -w "$APPS" ] || { APPS="$HOME/Applications"; mkdir -p "$APPS"; }
            local target="$APPS/$TITLE.app" tmp="$APPS/.$TITLE.installing" old
            if installed_is_current "$target"; then
                log "Déjà installée, version égale ou plus récente : $(cat "$target/Contents/Resources/build-id")"
                if [ -z "${EONORA_NO_RELAUNCH:-}" ]; then
                    if [ -n "$(running_app "$target")" ]; then open "http://127.0.0.1:$PORT"; else open -n "$target"; fi
                fi
                exit 20
            fi
            rm -rf "$tmp"
            ditto --noqtn "$BUNDLE" "$tmp" || fail "Impossible de copier l'application dans Applications. Vérifie l'espace disque disponible."
            quit_running_app "$target"
            for old in "$target" "$APPS/$NAME.app" "$HOME/Applications/$NAME.app"; do
                [ -d "$old/Contents/Resources/app" ] && import_portal_files "$old/Contents/Resources/app"
                set_aside "$old" "$(basename "$old")"
            done
            [ -e "$target" ] && fail "L'ancienne application n'a pas pu être déplacée. Mets-la à la corbeille depuis Applications, puis recommence."
            mv "$tmp" "$target" || fail "Impossible d'installer l'application."
            log "Installée : $target"
            [ -n "${EONORA_NO_RELAUNCH:-}" ] || open -n "$target"
            exit 20
            ;;
    esac

    # 2. Reprendre réglages et fichiers de l'ancienne installation.
    import_config "$project"
    if [ -n "$project" ] && [ ! -f "$FILES/.imported" ]; then
        import_portal_files "$project"
    fi
    touch "$FILES/.imported"

    # 3. Trouver les données.
    local data rc
    data="$(choose_data_dir)"; rc=$?
    if [ "$rc" -eq 2 ]; then
        fail "Le dossier de tes clients est introuvable :
$(cat "$DATA_RECORD")

S'il a été déplacé ou renommé, remets-le à sa place puis rouvre l'application."
    elif [ "$rc" -ne 0 ]; then
        data="$HOME/Desktop/$NAME Database"
        mkdir -p "$data" || fail "Impossible de créer le dossier de tes clients sur le Bureau."
        notice "Aucun dossier client n'a été trouvé sur ce Mac, l'app démarre donc vide.

Si tu avais déjà des clients, n'ajoute rien et contacte Johan."
    fi
    [ -w "$data" ] || fail "L'app ne peut pas écrire dans le dossier de tes clients :
$data"
    printf '%s\n' "$data" >"$DATA_RECORD"
    log "Données : $data"

    # 4. Sauvegarde légère avant la première ouverture de cette version.
    local backup="$SUPPORT/sauvegardes/avant-$BUILD.tar.gz"
    if [ ! -f "$backup" ] && has_data "$data"; then
        mkdir -p "$SUPPORT/sauvegardes"
        (cd "$data" && {
            find . -maxdepth 1 \( -name 'marion.db*' -o -name '.marion_auth*.json' -o -name '.oauth_tokens*' \)
            find . -path '*/.99_Admin/project.json'
        }) >"$SUPPORT/sauvegardes/liste.txt"
        if tar -czf "$backup.tmp" -C "$data" -T "$SUPPORT/sauvegardes/liste.txt"; then
            chmod 600 "$backup.tmp"; mv "$backup.tmp" "$backup"; log "Sauvegarde : $backup"
        else
            rm -f "$backup.tmp"
            fail "La sauvegarde de tes données a échoué, l'app ne s'est donc pas ouverte. Vérifie l'espace disque disponible."
        fi
    fi

    # 5. Copier le programme et son Python (une fois par version).
    if [ ! -f "$CODE/.complete" ]; then
        rm -rf "$CODE" "$CODE.tmp"
        mkdir -p "$SUPPORT/runtime"
        ditto --noqtn "$RES/app" "$CODE.tmp" && ditto --noqtn "$RES/python-$ARCH" "$CODE.tmp/python" \
            && ditto --noqtn "$RES/cuisine-$ARCH" "$CODE.tmp/cuisine" \
            || fail "L'installation n'a pas pu se terminer. Vérifie l'espace disque disponible (500 Mo)."
        local d
        for d in $PORTAL_DIRS; do
            mkdir -p "$FILES/$d"
            rm -rf "${CODE:?}.tmp/static/$d"
            ln -s "$FILES/$d" "$CODE.tmp/static/$d"
        done
        touch "$CODE.tmp/.complete"
        mv "$CODE.tmp" "$CODE" || fail "L'installation n'a pas pu se terminer."
        for d in "$SUPPORT/runtime"/*; do
            [ "$d" = "$CODE" ] || rm -rf "$d"
        done
    fi

    # 6. Icône du Bureau : l'ancienne ne s'ouvre plus, on la remplace par un raccourci.
    local icon="$HOME/Desktop/$TITLE.app" previous="$HOME/Desktop/$NAME.app"
    if [ -L "$previous" ]; then rm -f "$previous"; else set_aside "$previous" "$NAME (Bureau).app"; fi
    if [ -L "$icon" ]; then ln -sfn "$BUNDLE" "$icon"; elif [ ! -e "$icon" ]; then ln -s "$BUNDLE" "$icon"; fi
    eject_installers </dev/null >/dev/null &
    log "=== prepare OK"
}

free_port() {
    local pid
    for pid in $(lsof -nP -tiTCP:"$PORT" -sTCP:LISTEN); do
        case "$(ps -p "$pid" -o command=)" in
            *franck_server.py*) log "Arrêt d'un ancien serveur Eonora ($pid)"; kill "$pid" ;;
            *) fail "Un autre programme utilise déjà la place de l'app (port $PORT). Redémarre le Mac puis réessaie." ;;
        esac
    done
    for _ in 1 2 3 4 5 6 7 8 9 10; do
        [ -z "$(lsof -nP -tiTCP:"$PORT" -sTCP:LISTEN)" ] && return 0
        sleep 0.5
    done
    fail "L'ancienne version de l'app ne s'arrête pas. Redémarre le Mac puis réessaie."
}

serve() {
    free_port
    local data
    data="$(cat "$DATA_RECORD")"
    [ -d "$data" ] || fail "Le dossier de tes clients est introuvable : $data"
    unset PYTHONPATH PYTHONHOME
    export MARION_INSTALLED_APP=1 FLASK_ENV=production HOST=127.0.0.1 PORT PYTHONNOUSERSITE=1 PYTHONUNBUFFERED=1
    export DATA_PATH="$data" DATABASE_URL="sqlite:///$data/marion.db" STATIC_FOLDER="$CODE/.dist"
    SSL_CERT_FILE="$(echo "$CODE"/python/lib/python3.*/site-packages/certifi/cacert.pem)"
    export SSL_CERT_FILE
    cd "$CODE" || fail "Installation incomplète. Rouvre l'application."
    mv -f "$SUPPORT/logs/serveur.log" "$SUPPORT/logs/serveur-precedent.log" 2>/dev/null
    # Gazette, corbeille et préparation de Franck. S'arrête tout seul avec le serveur.
    "$CODE/cuisine" >"$SUPPORT/logs/cuisine.log" 2>&1 &
    exec "$CODE/python/bin/python3" "$CODE/franck_server.py" >"$SUPPORT/logs/serveur.log" 2>&1
}

case "${1:-}" in
    prepare) prepare ;;
    serve) serve ;;
    *) exit 64 ;;
esac
