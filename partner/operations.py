"""Offline operations for the local partner sandbox. Always use an explicit database path."""
import argparse
from pathlib import Path
import sqlite3

TABLES=("events","cases","audit","policies","active","recovery","assignments","escalations")
def checked(path,mode):
    conn=sqlite3.connect(path.resolve().as_uri()+"?mode="+mode,uri=True,timeout=5)
    if conn.execute("PRAGMA quick_check").fetchone()[0]!="ok":
        conn.close()
        raise ValueError("Database failed integrity check")
    existing={row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    if not set(TABLES)<=existing:
        conn.close()
        raise ValueError("Expected a WINCH partner database")
    return conn

def copy_database(source,target):
    with target.open("xb"):pass
    try:
        src=checked(source,"ro")
        try:
            dst=sqlite3.connect(target)
            try:src.backup(dst)
            finally:dst.close()
        finally:src.close()
        checked(target,"ro").close()
    except BaseException:
        target.unlink(missing_ok=True)
        raise

def purge(path,tenant,apply):
    db=checked(path,"rw" if apply else "ro")
    try:
        with db:
            if apply:
                db.execute("PRAGMA secure_delete=ON")
                db.execute("BEGIN IMMEDIATE")
            counts={}
            for table in TABLES:
                counts[table]=db.execute(f"SELECT COUNT(*) FROM {table} WHERE tenant=?",(tenant,)).fetchone()[0]
                if apply:db.execute(f"DELETE FROM {table} WHERE tenant=?",(tenant,))
            return counts
    finally:db.close()

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    sub=p.add_subparsers(dest="command",required=True)
    for name in ("backup","restore"):
        cmd=sub.add_parser(name)
        cmd.add_argument("source",type=Path);cmd.add_argument("new_destination",type=Path)
    cmd=sub.add_parser("purge")
    cmd.add_argument("database",type=Path);cmd.add_argument("tenant");cmd.add_argument("--apply",action="store_true")
    args=p.parse_args()
    if args.command=="purge":print(purge(args.database,args.tenant,args.apply))
    else:copy_database(args.source,args.new_destination)
