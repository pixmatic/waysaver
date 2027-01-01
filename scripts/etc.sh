#!/bin/sh
# Keeps in /etc/waysaver a copy of the themes, sets and drawings, which is what
# waysaver uses; the ones next to this script are only its source. So the
# administrator can change or delete any of them in /etc, and an update respects
# it: it only replaces the copies that are as they were installed. Next to a
# changed one whose source is new, it leaves the new one as .pacnew, as pacman does.
#
# Installed with the themes (in <prefix>/share/waysaver), and run as root by
# packages and by install.sh:
#   etc.sh before    before updating the source: notes what was changed
#   etc.sh after     after installing or updating it: copies what is due
#   etc.sh remove    before uninstalling: deletes the copies nobody changed
set -eu

source=$(dirname "$(realpath "$0")")
etc=${WAYSAVER_ETC:-/etc/waysaver}
notes=${WAYSAVER_NOTES:-/run/waysaver-update}

# What there is in the source, as relative paths.
files() {
    (cd "$source" && find themes sets shaders classics -type f 2>/dev/null)
}

case ${1:-} in
    before)
        # Each file with how its copy is: same, changed (and the checksum of its
        # source) or deleted.
        files | while read -r file; do
            if [ ! -e "$etc/$file" ]; then
                echo "deleted $file"
            elif cmp -s "$source/$file" "$etc/$file"; then
                echo "same $file"
            else
                echo "changed $file $(cksum < "$source/$file")"
            fi
        done > "$notes"
        ;;
    after)
        [ -e "$notes" ] || : > "$notes"  # the first time
        files | while read -r file; do
            if grep -qxF "deleted $file" "$notes"; then
                continue
            fi
            if [ -e "$etc/$file" ] && ! grep -qxF "same $file" "$notes"; then
                if ! cmp -s "$source/$file" "$etc/$file" &&
                    ! grep -qxF "changed $file $(cksum < "$source/$file")" "$notes"; then
                    cp -p "$source/$file" "$etc/$file.pacnew"
                    echo "waysaver: $etc/$file installed as $etc/$file.pacnew"
                fi
                continue
            fi
            mkdir -p "$(dirname "$etc/$file")"
            cp -p "$source/$file" "$etc/$file"
        done
        # Those that this version doesn't have any more.
        sed -n 's/^same //p' "$notes" | while read -r file; do
            [ -e "$source/$file" ] || rm -f "$etc/$file"
        done
        rm -f "$notes"
        ;;
    remove)
        files | while read -r file; do
            ! cmp -s "$source/$file" "$etc/$file" || rm -f "$etc/$file"
            rm -f "$etc/$file.pacnew"
        done
        for dir in themes sets shaders classics .; do
            rmdir "$etc/$dir" 2>/dev/null || true  # unless something of yours is left
        done
        ;;
    *)
        echo "usage: $0 before|after|remove" >&2
        exit 2
        ;;
esac
