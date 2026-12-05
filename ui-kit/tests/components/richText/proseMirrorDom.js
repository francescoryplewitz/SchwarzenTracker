// jsdom has no layout and no Range rects: ProseMirror measures the selection to scroll it into view after each change
const emptyRect = () => ({ top: 0, right: 0, bottom: 0, left: 0, width: 0, height: 0, x: 0, y: 0 })

Range.prototype.getClientRects ??= () => [emptyRect()]
Range.prototype.getBoundingClientRect ??= emptyRect
