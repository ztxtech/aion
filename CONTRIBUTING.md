# Contributing to AION

AION is developed on the `Orca` branch. Historical OpenCode plugin and `aion-ts` work stays on `master`.

## Requirements

- Node.js 20 or newer. CI runs Node.js 20, 22, 24, and 26.
- npm and a POSIX shell.

## Development setup

Clone the repository and create a topic branch from `Orca`:

```sh
git switch Orca
git pull --ff-only
git switch -c my-change
```

The unit tests have no npm dependencies, so no install step is required. Run commands from the repository root.

## Checks

Run the same checks as CI before opening a pull request:

```sh
git ls-files -z '*.js' '*.mjs' '*.cjs' | xargs -0 -r -n1 node --check
npm test
```

`npm test` runs `node --test test/*.test.mjs`. The optional Magpie integration test requires a local Magpie installation with `library project` support and is not part of standard CI:

```sh
npm run test:magpie
```

Do not use the repository tests to contact external services or publish packages.

## Pull requests

1. Open an issue or discussion first for larger changes to behavior, interfaces, or the research workflow.
2. Keep each pull request focused on one problem and include tests for behavior changes.
3. Update documentation, templates, or guides when setup or behavior changes.
4. Fill out the pull request template and describe the commands you ran.
5. Open the pull request against `Orca`. The required `CI gate` check must pass.

Remove credentials, tokens, private data, and unrelated build artifacts before committing or posting logs.

## Reporting bugs and requesting features

Use the issue templates at <https://github.com/ztxtech/aion/issues/new/choose>. For questions and open-ended ideas, use GitHub Discussions at <https://github.com/ztxtech/aion/discussions>; other support channels are listed in [SUPPORT.md](.github/SUPPORT.md). Participation is governed by the [Code of Conduct](.github/CODE_OF_CONDUCT.md). Report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md), not in a public issue.

## License

By contributing, you agree that your contributions are licensed under the MIT License in [LICENSE](LICENSE).
