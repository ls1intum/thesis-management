# Diagram sources

Editable [draw.io](https://www.drawio.com/) sources of the diagrams in `static/files/`. Open a
`.drawio` file in draw.io (desktop app, web app or the VS Code extension), edit it, and export it
as SVG to the matching file in `static/files/`.

When exporting, turn off **Include a copy of my diagram**. Embedding the diagram puts it into a
very long attribute on the `<svg>` tag, which Docusaurus cannot read: it then warns
"can't be read correctly" and cannot set the image's size.
