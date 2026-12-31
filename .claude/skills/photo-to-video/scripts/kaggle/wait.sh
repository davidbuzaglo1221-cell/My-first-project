# wait until any named kernel leaves "running"/"queued"
while :; do for s in "$@"; do r=$(curl -s -m 20 "https://www.kaggle.com/api/v1/kernels/status?userName=davidbuzaglo20269&kernelSlug=$s"); case "$r" in *running*|*queued*|"") ;; *) echo "$s $r"; exit;; esac; done; sleep 30; done
