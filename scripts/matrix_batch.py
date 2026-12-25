"""Check or extend a group in a POSIX checkout. Keep the checkout fixed during a run."""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import subprocess


def source_id(root):
    digest = hashlib.sha256()
    for folder in ("engine", "cards", "sim"):
        for file in sorted((root / folder).rglob("*")):
            if file.suffix in (".ts", ".json"):
                digest.update(str(file.relative_to(root)).encode())
                digest.update(file.read_bytes())
    digest.update((root / "package-lock.json").read_bytes())
    return digest.hexdigest()


def inspect(root, group, shards, decks):
    pairs = [p for a in decks for b in decks if a < b for p in ([a,b],[b,a])]
    counts = []
    for w in range(shards):
        path = root / "results" / f"{group}{w}.jsonl"
        count = 0
        if path.exists():
            with path.open() as stream:
                for line in stream:
                    i = count * shards + w
                    x = json.loads(line)
                    if not (line.endswith("\n") and i < len(pairs)*300
                            and x["seed"] == 100000 + 7919*i
                            and x["names"] == pairs[i%len(pairs)]
                            and x["hard"] is (i//len(pairs)%6 == 5)
                            and x["win"] in (0,1) and x["first"] in (0,1)
                            and x["turns"] > 0 and x["reason"] and len(x["drawn"]) == 2):
                        raise ValueError(f"Unexpected result in {path} line {count+1}")
                    count += 1
        counts.append(count)
    print(group, sum(counts), "verified of", len(pairs)*300, flush=True)
    return counts, len(pairs)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("group", choices=["arch", "release"])
    parser.add_argument("--through", type=int, choices=range(1,301), metavar="ROUND",
                        help="extend an initialized run through this round (default check only)")
    args = parser.parse_args()
    group = args.group
    shards = 6 if group == "arch" else 2
    root = Path.cwd()
    out = root / "results"
    out.mkdir(exist_ok=True)
    with (out / (group + ".lock")).open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        script = ("import {ARCHETYPE_DECKS as decks} from './sim/archetypes.ts';"
                  if group == "arch" else "import {basic as decks} from './cards/basic.ts';")
        decks = json.loads(subprocess.check_output(["node","--import","tsx","--input-type=module",
                          "-e",script+"console.log(JSON.stringify(decks))"]))
        paths = {out/f"{group}{w}.jsonl" for w in range(shards)}
        if set(out.glob(group+"*.jsonl")) - paths:
            raise ValueError("Other shard layout detected. Use a fresh output directory.")
        counts, width = inspect(root, group, shards, decks)
        if args.through is None:
            return
        manifest = out/(group+".source")
        stamp = source_id(root)
        if not manifest.exists():
            if sum(counts):
                raise ValueError("Existing run without a source manifest. Check only, no append.")
            manifest.write_text(stamp)
        if manifest.read_text() != stamp:
            raise ValueError("Source changed. Do not mix snapshots.")
        jobs = []
        try:
            for w, n in enumerate(counts):
                if n*shards+w < width*args.through:
                    jobs.append(subprocess.Popen(["node","--import","tsx","sim/matrix.ts",str(w),
                                                  str(shards),group,str(args.through)],
                                                 pass_fds=(lock.fileno(),)))
            codes = [j.wait() for j in jobs]
            if any(codes):
                raise RuntimeError(codes)
        finally:
            for job in jobs:
                if job.poll() is None:
                    job.terminate()
                job.wait()
        counts, width = inspect(root, group, shards, decks)
        if min(counts)*shards < width*args.through:
            raise RuntimeError("Incomplete round")


if __name__ == "__main__":
    main()
