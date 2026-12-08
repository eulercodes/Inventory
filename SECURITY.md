# Security policy

## Supported versions

Only the latest release on the `main` branch receives fixes.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use **Security → Report a vulnerability** on the repository page to open a private advisory. Include:

- what you found and where
- steps to reproduce it
- the browser and version
- the impact you expect

You can expect an acknowledgement within a few days. Fixes are published together with a note in the changelog.

## Scope notes

- The app runs entirely in your browser and uploads nothing.
- Library files can contain links and images from other sites. They are escaped before display, but treat library files from other people as untrusted input.
- Anything you commit to a public repository is public. Do not commit data you want to keep private.
