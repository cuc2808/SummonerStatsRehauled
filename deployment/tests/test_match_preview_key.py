import subprocess
import time
import uuid
from pathlib import Path

name = 'summonerstats-key-test-' + uuid.uuid4().hex[:8]
script = (Path(__file__).resolve().parents[1] / 'migrate-match-preview-key.sql').read_text()

def docker(*args, text=None, check=True):
    return subprocess.run(['docker', *args], input=text, text=True, capture_output=True, check=check)

def sql(statement, check=True):
    return docker('exec', '-i', name, 'psql', '-X', '-U', 'postgres', '-d', 'deployment_test', '-At', '-v', 'ON_ERROR_STOP=1', text=statement, check=check)

def key():
    return sql("SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid='matchpreview'::regclass AND contype='p';").stdout.strip()

docker('run', '-d', '--name', name, '-e', 'POSTGRES_PASSWORD=temporary-test-password', '-e', 'POSTGRES_DB=deployment_test', 'postgres:16.2')
try:
    for _ in range(60):
        ready = docker('exec', name, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres', '-d', 'deployment_test', check=False)
        if ready.returncode == 0:
            break
        time.sleep(1)
    else:
        raise AssertionError('Temporary PostgreSQL did not become ready')
    sql("""
        CREATE TABLE matchpreview (matchid varchar(255) PRIMARY KEY, puuid varchar(255) NOT NULL, championid varchar(255), kills integer NOT NULL);
        INSERT INTO matchpreview VALUES ('shared-match', 'player-one', 'Ahri', 7), ('other-match', 'player-one', 'Garen', 2);
    """)
    before = sql('SELECT * FROM matchpreview ORDER BY matchid, puuid;').stdout
    duplicate = sql("INSERT INTO matchpreview VALUES ('shared-match', 'player-two', 'Zed', 9);", check=False)
    assert duplicate.returncode != 0 and 'duplicate key value' in duplicate.stderr
    print('PASS: reproduced duplicate match ID with the legacy key', flush=True)
    sql(script)
    assert key() == 'PRIMARY KEY (matchid, puuid)', key()
    assert sql('SELECT * FROM matchpreview ORDER BY matchid, puuid;').stdout == before
    sql(script)
    assert sql('SELECT * FROM matchpreview ORDER BY matchid, puuid;').stdout == before
    print('PASS: migration preserves every existing value and can be repeated', flush=True)
    sql("INSERT INTO matchpreview VALUES ('shared-match', 'player-two', 'Zed', 9);")
    assert sql('SELECT count(*) FROM matchpreview;').stdout.strip() == '3'
    assert sql("SELECT championid || ':' || kills FROM matchpreview WHERE matchid='shared-match' AND puuid='player-one';").stdout.strip() == 'Ahri:7'
    duplicate = sql("INSERT INTO matchpreview VALUES ('shared-match', 'player-two', 'Zed', 9);", check=False)
    assert duplicate.returncode != 0 and 'duplicate key value' in duplicate.stderr
    print('PASS: different players share a match while the same player-match pair remains unique', flush=True)
    sql("""
        DROP TABLE matchpreview;
        CREATE TABLE matchpreview (matchid varchar(255) PRIMARY KEY, puuid varchar(255));
        INSERT INTO matchpreview VALUES ('missing-player', NULL);
    """)
    rejected = sql(script, check=False)
    assert rejected.returncode != 0 and 'no player ID' in rejected.stderr
    assert key() == 'PRIMARY KEY (matchid)'
    assert sql('SELECT count(*) FROM matchpreview WHERE puuid IS NULL;').stdout.strip() == '1'
    print('PASS: incomplete legacy data aborts without changing the key or deleting rows', flush=True)
    sql("""
        UPDATE matchpreview SET puuid='player-one';
        CREATE TABLE dependent (matchid varchar(255) REFERENCES matchpreview(matchid));
        INSERT INTO dependent VALUES ('missing-player');
    """)
    rejected = sql(script, check=False)
    assert rejected.returncode != 0 and 'Other tables reference' in rejected.stderr
    assert key() == 'PRIMARY KEY (matchid)'
    assert sql('SELECT count(*) FROM dependent;').stdout.strip() == '1'
    print('PASS: referenced legacy keys abort without cascading or removing data', flush=True)
finally:
    docker('rm', '-f', '-v', name, check=False)
