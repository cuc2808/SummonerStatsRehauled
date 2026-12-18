"""Run after Maven verify; inspect names/manifest only, never print resource contents."""
from pathlib import Path
import sys
import zipfile

artifact = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("target/app.jar")
with zipfile.ZipFile(artifact) as jar:
    names = set(jar.namelist())
    forbidden = [name for name in names if name == "config.properties" or name.startswith("http/")
                 or Path(name).name == ".env" or Path(name).name.startswith(".env.")]
    if forbidden:
        raise SystemExit("STOP: production jar includes local configuration or development request files")
    for required in ("app/Main.class", "app/service/TimelineService.class", "app/service/MatchCollector.class"):
        if required not in names:
            raise SystemExit("STOP: production jar is missing a required application class")
    if "Main-Class: app.Main" not in jar.read("META-INF/MANIFEST.MF").decode():
        raise SystemExit("STOP: production jar has an unexpected entry point")
print("PASS: executable production jar contains the application and excludes local configuration/request files")
