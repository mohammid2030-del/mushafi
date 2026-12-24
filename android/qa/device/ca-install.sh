# Runs as root on the emulator: adds the test CA to the system store for this boot only (tmpfs, nothing written to
# /system). Android 14 reads CAs from the Conscrypt APEX, bound into zygote's mount namespace.
set -e
NAME="$1"; COPY=/data/local/tmp/cacopy
rm -rf $COPY; mkdir -p -m 700 $COPY
APEX=/apex/com.android.conscrypt/cacerts
if [ -d $APEX ] && [ "$(getprop ro.build.version.sdk)" -ge 34 ]; then cp $APEX/* $COPY/; else cp /system/etc/security/cacerts/* $COPY/; fi
mount -t tmpfs tmpfs /system/etc/security/cacerts
mv $COPY/* /system/etc/security/cacerts/
cp /data/local/tmp/ca.pem /system/etc/security/cacerts/$NAME
chown root:root /system/etc/security/cacerts/*
chmod 644 /system/etc/security/cacerts/*
chcon u:object_r:system_file:s0 /system/etc/security/cacerts/* 2>/dev/null || true
if [ -d $APEX ] && [ "$(getprop ro.build.version.sdk)" -ge 34 ]; then
  for Z in $(pidof zygote) $(pidof zygote64); do nsenter --mount=/proc/$Z/ns/mnt -- /system/bin/mount --bind /system/etc/security/cacerts $APEX; done
fi
ls /system/etc/security/cacerts | grep -c . 
