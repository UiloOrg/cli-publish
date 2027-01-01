## Usage

Preview the release flow from a package directory:

```bash
pnpm exec uilo-release
pnpm exec uilo-release plan
```

Prepare release files for a release PR:

```bash
pnpm exec uilo-release prepare-pr --bump minor --reason "describe the new capability"
```

Run the prepublish guard before publishing and verify the public registry after publishing:

```bash
pnpm exec uilo-release prepublish-guard
pnpm exec uilo-release verify
```

Apply a version bump, build, publish, tag and commit locally when needed:

```bash
pnpm exec uilo-release --apply --bump patch
```

The package also exposes `publish:internal` for the local restricted registry and `audit:published-docs` for checking published documentation language residue.
