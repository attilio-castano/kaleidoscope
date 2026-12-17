"""An error can outlive the source. Rendering it needs the text again."""


@fieldwise_init
struct Diagnostic(Copyable, Writable):
    """A zero-based byte offset into the original source and an explanation."""

    var offset: Int
    var message: String

    def write_to(self, mut writer: Some[Writer]):
        writer.write("at byte ", self.offset, ": ", self.message)

    def render(self, source: StringSpan) -> String:
        """Preserve tabs and count one column per other code point."""
        var data = source.as_bytes()
        var line = 1
        var start = 0
        var end = 0
        while end < len(data) and end < self.offset:
            if data[end] == 10:
                line += 1
                start = end + 1
            end += 1
        var indent = String()
        for i in range(start, end):
            if data[i] == 9:
                indent += "\t"
            elif data[i] < 128 or data[i] >= 192:
                # Skip UTF-8 continuation bytes in comments before end of input.
                indent += " "
        while end < len(data) and data[end] != 10:
            end += 1
        if end > start and data[end - 1] == 13:
            end -= 1
        return String(
            "line ",
            line,
            ", byte ",
            self.offset,
            ": ",
            self.message,
            "\n",
            source[byte=start:end],
            "\n",
            indent,
            "^",
        )
