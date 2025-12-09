# AutoCanvas

**AutoCanvas** accelerates the collection of course material from the [Canvas LMS](https://www.instructure.com/canvas) UI by providing a minimal, terminal-based interface with direct access to file browsing and bulk download selection.

## Getting Started

Get your Canvas Access Token by following the steps [here](https://community.canvaslms.com/t5/Canvas-Basics-Guide/How-do-I-manage-API-access-tokens-in-my-user-account/ta-p/615312).

### Installation

```bash
bun install
```

### Available Scripts

Run the application:

```bash
bun run start
```

Run type checking:

```bash
bun run typecheck
```

Run tests:

```bash
bun run test
```

## Future Work

- **Caching**: Implement local caching to reduce API calls and improve performance across sessions.
- **Robust Validation**: Enhance validation logic for Canvas URLs and Access Tokens.
- **Course Filtering**: Enable customization of course filters; currently only support & defaults to latest academic year.
