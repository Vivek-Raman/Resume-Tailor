dev:
	@python3 build.py --prepare-only
	@npm run tauri dev

build:
	@python3 build.py
