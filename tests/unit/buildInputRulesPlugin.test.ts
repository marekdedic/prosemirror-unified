import type { EditorView } from "prosemirror-view";

import { baseKeymap } from "prosemirror-commands";
import { InputRule, undoInputRule } from "prosemirror-inputrules";
import { keymap } from "prosemirror-keymap";
import {
  type DOMOutputSpec,
  type Node as ProseMirrorNode,
  Schema,
} from "prosemirror-model";
import {
  EditorState,
  NodeSelection,
  Plugin,
  PluginKey,
  TextSelection,
  type Transaction,
} from "prosemirror-state";
import { builders } from "prosemirror-test-builder";
import { expect, type Mock, test, vi } from "vitest";
import { type ProseMirrorEditor, renderProseMirror } from "vitest-prosemirror";

import { buildInputRulesPlugin } from "../../src/buildInputRulesPlugin";
import { EnterInputRule } from "../../src/EnterInputRule";
import { Extension } from "../../src/Extension";
import { ExtensionManager } from "../../src/ExtensionManager";
import { MarkInputRule } from "../../src/MarkInputRule";
import { MockNodeExtension } from "../mocks/MockNodeExtension";

const schemaWithBold = new Schema<string, string>({
  marks: {
    bold: { toDOM: (): DOMOutputSpec => ["b", 0] },
    code: { code: true, toDOM: (): DOMOutputSpec => ["code", 0] },
  },
  nodes: {
    doc: { content: "paragraph+" },
    paragraph: { content: "text*", toDOM: (): DOMOutputSpec => ["p", 0] },
    text: {},
  },
});

const { bold, code, doc, paragraph } = builders(schemaWithBold);

class BoldInputRuleExtension extends MockNodeExtension<{ type: "bold" }> {
  public override proseMirrorInputRules(
    proseMirrorSchema: Schema<string, string>,
  ): Array<InputRule> {
    return [
      new MarkInputRule(
        /(?<opening><b>)(?<content>[^\s](?:.*[^\s])?)(?<closing><\/b>)(?<trailing>[\s\S])$/u,
        proseMirrorSchema.marks["bold"],
      ),
    ];
  }
}

const testerWithBoldRule = (): ProseMirrorEditor => {
  const extension = new BoldInputRuleExtension();
  const manager = new ExtensionManager([extension]);

  return renderProseMirror(doc(paragraph()), {
    editorProps: {
      // The base keymap comes after the input rules so that they get the
      // Enter key first, just like in ProseMirrorUnified.
      plugins: [
        buildInputRulesPlugin(manager, schemaWithBold),
        keymap(baseKeymap),
      ],
    },
  });
};

test("buildInputRulesPlugin collects the input rules of extensions that aren't syntax extensions", () => {
  class PlainBoldExtension extends Extension {
    public override proseMirrorInputRules(
      proseMirrorSchema: Schema<string, string>,
    ): Array<InputRule> {
      return new BoldInputRuleExtension().proseMirrorInputRules(
        proseMirrorSchema,
      );
    }
  }
  const manager = new ExtensionManager([new PlainBoldExtension()]);
  const testEditor = renderProseMirror(doc(paragraph()), {
    editorProps: {
      plugins: [
        buildInputRulesPlugin(manager, schemaWithBold),
        keymap(baseKeymap),
      ],
    },
  });
  testEditor.setSelection("end");
  testEditor.type("Hello <b>World</b>{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(
    doc(paragraph("Hello ", bold("World")), paragraph()),
  );
});

test("buildInputRulesPlugin tries the input rules of extensions that aren't syntax extensions after those of syntax extensions", () => {
  class PlainExtension extends Extension {
    public override proseMirrorInputRules(): Array<InputRule> {
      return [new InputRule(/x$/u, "plain")];
    }
  }
  class SyntaxRuleExtension extends MockNodeExtension<{ type: "syntax" }> {
    public override proseMirrorInputRules(): Array<InputRule> {
      return [new InputRule(/x$/u, "syntax")];
    }
  }
  const manager = new ExtensionManager([
    new PlainExtension(),
    new SyntaxRuleExtension(),
  ]);
  const testEditor = renderProseMirror(doc(paragraph()), {
    editorProps: {
      plugins: [buildInputRulesPlugin(manager, schemaWithBold)],
    },
  });
  testEditor.setSelection("end");
  testEditor.type("x");

  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("syntax")));
});

test("buildInputRulesPlugin applies an input rule on Enter", () => {
  expect.assertions(1);

  const testEditor = testerWithBoldRule();
  testEditor.setSelection("end");
  testEditor.type("Hello <b>World</b>");
  testEditor.type("{Enter}");

  const expectedDoc = doc(paragraph("Hello ", bold("World")), paragraph());

  expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
});

test("buildInputRulesPlugin applies an input rule on Enter over a selection", () => {
  expect.assertions(1);

  const testEditor = testerWithBoldRule();
  testEditor.setSelection("end");
  testEditor.type("Hello <b>World</b>XYZ");
  // Select "XYZ", which Enter replaces
  const end = testEditor.state.selection.from;
  testEditor.setSelection({ anchor: end - 3, head: end });
  testEditor.type("{Enter}");

  const expectedDoc = doc(paragraph("Hello ", bold("World")), paragraph());

  expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
});

test("buildInputRulesPlugin only splits the block when Enter matches no rule", () => {
  expect.assertions(1);

  const testEditor = testerWithBoldRule();
  testEditor.setSelection("end");
  testEditor.type("Hello");
  testEditor.type("{Enter}");

  const expectedDoc = doc(paragraph("Hello"), paragraph());

  expect(testEditor.doc).toEqualProseMirrorNode(expectedDoc);
});

// Replaces "!!" with "‼" on Enter, and nothing else
class DoubleExclamationExtension extends MockNodeExtension<{ type: "x" }> {
  public override proseMirrorInputRules(): Array<InputRule> {
    return [
      new EnterInputRule(/!!\n$/u, (state, _, start, end) =>
        state.tr.insertText("‼", start, end),
      ),
    ];
  }
}

const testerWithEnterRule = (): ProseMirrorEditor => {
  const manager = new ExtensionManager([new DoubleExclamationExtension()]);

  return renderProseMirror(doc(paragraph()), {
    editorProps: {
      plugins: [
        buildInputRulesPlugin(manager, schemaWithBold),
        keymap(baseKeymap),
      ],
    },
  });
};

test("buildInputRulesPlugin stops Enter when an EnterInputRule applies", () => {
  const testEditor = testerWithEnterRule();
  testEditor.setSelection("end");
  testEditor.type("Hello!!");
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("Hello‼")));
});

test("buildInputRulesPlugin splits the block when an EnterInputRule doesn't apply", () => {
  const testEditor = testerWithEnterRule();
  testEditor.setSelection("end");
  testEditor.type("Hello!");
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(
    doc(paragraph("Hello!"), paragraph()),
  );
});

test("buildInputRulesPlugin undoes an EnterInputRule applied on Enter without inserting a line ending", () => {
  const testEditor = testerWithEnterRule();
  testEditor.setSelection("end");
  testEditor.type("Hello!!");
  testEditor.type("{Enter}");

  expect(testEditor.command(undoInputRule)).toBe(true);
  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("Hello!!")));
});

test("buildInputRulesPlugin stops Enter when a non-undoable EnterInputRule applies", () => {
  const extension = new (class extends MockNodeExtension<{ type: "x" }> {
    public override proseMirrorInputRules(): Array<InputRule> {
      return [
        new EnterInputRule(
          /!!\n$/u,
          (state, _, start, end) => state.tr.insertText("‼", start, end),
          { undoable: false },
        ),
      ];
    }
  })();
  const testEditor = renderProseMirror(doc(paragraph()), {
    editorProps: {
      plugins: [
        buildInputRulesPlugin(
          new ExtensionManager([extension]),
          schemaWithBold,
        ),
        keymap(baseKeymap),
      ],
    },
  });
  testEditor.setSelection("end");
  testEditor.type("Hello!!");
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("Hello‼")));
  expect(testEditor.command(undoInputRule)).toBe(false);
});

test.each([["Alt"], ["Control"], ["Meta"], ["Shift"]])(
  "buildInputRulesPlugin doesn't apply input rules on %s-Enter",
  (modifier) => {
    const boldEditor = testerWithBoldRule();
    boldEditor.setSelection("end");
    boldEditor.type("Hello <b>World</b>");
    boldEditor.type(`{${modifier}-Enter}`);

    expect(boldEditor.doc).toEqualProseMirrorNode(
      doc(paragraph(schemaWithBold.text("Hello <b>World</b>"))),
    );

    const enterEditor = testerWithEnterRule();
    enterEditor.setSelection("end");
    enterEditor.type("Hello!!");
    enterEditor.type(`{${modifier}-Enter}`);

    expect(enterEditor.doc).toEqualProseMirrorNode(doc(paragraph("Hello!!")));
  },
);

test("buildInputRulesPlugin keeps an earlier rule undoable after a non-undoable EnterInputRule", () => {
  const extension = new (class extends MockNodeExtension<{ type: "x" }> {
    public override proseMirrorInputRules(): Array<InputRule> {
      return [
        new InputRule(/->$/u, "→"),
        // Changes neither the document nor the selection, so the input
        // rules plugin keeps the record of the rule above
        new EnterInputRule(/→\n$/u, (state) => state.tr.setMeta("noop", true), {
          undoable: false,
        }),
      ];
    }
  })();
  const testEditor = renderProseMirror(doc(paragraph()), {
    editorProps: {
      plugins: [
        buildInputRulesPlugin(
          new ExtensionManager([extension]),
          schemaWithBold,
        ),
        keymap(baseKeymap),
      ],
    },
  });
  testEditor.setSelection("end");
  testEditor.type("a->");
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("a→")));
  expect(testEditor.command(undoInputRule)).toBe(true);
  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("a->")));
});

test("buildInputRulesPlugin applies an EnterInputRule before other rules on Enter", () => {
  const extension = new (class extends MockNodeExtension<{ type: "x" }> {
    public override proseMirrorInputRules(): Array<InputRule> {
      return [
        new InputRule(/!!\n$/u, "?"),
        new EnterInputRule(/!!\n$/u, (state, _, start, end) =>
          state.tr.insertText("‼", start, end),
        ),
      ];
    }
  })();
  const testEditor = renderProseMirror(doc(paragraph()), {
    editorProps: {
      plugins: [
        buildInputRulesPlugin(
          new ExtensionManager([extension]),
          schemaWithBold,
        ),
        keymap(baseKeymap),
      ],
    },
  });
  testEditor.setSelection("end");
  testEditor.type("Hello!!");
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("Hello‼")));
});

test("buildInputRulesPlugin applies an EnterInputRule in a single transaction", () => {
  const transactionCountKey = new PluginKey<number>("transactionCount");
  const manager = new ExtensionManager([new DoubleExclamationExtension()]);
  const testEditor = renderProseMirror(doc(paragraph("Hello!!")), {
    editorProps: {
      plugins: [
        buildInputRulesPlugin(manager, schemaWithBold),
        keymap(baseKeymap),
        new Plugin<number>({
          key: transactionCountKey,
          state: {
            apply: (_, count): number => count + 1,
            init: (): number => 0,
          },
        }),
      ],
    },
  });
  testEditor.setSelection("end");
  const countBefore = transactionCountKey.getState(testEditor.state) ?? 0;
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("Hello‼")));
  expect(transactionCountKey.getState(testEditor.state)).toBe(countBefore + 1);
});

// Without the base keymap, nothing handles Enter after the rules, which
// would otherwise discard their undo record and the stored marks.
const testerWithRules = (
  rules: Array<InputRule>,
  document = doc(paragraph("Hello!!")),
  { withBaseKeymap = true } = {},
): ProseMirrorEditor => {
  const extension = new (class extends MockNodeExtension<{ type: "x" }> {
    public override proseMirrorInputRules(): Array<InputRule> {
      return rules;
    }
  })();
  const testEditor = renderProseMirror(document, {
    editorProps: {
      plugins: [
        buildInputRulesPlugin(
          new ExtensionManager([extension]),
          schemaWithBold,
        ),
        ...(withBaseKeymap ? [keymap(baseKeymap)] : []),
      ],
    },
  });
  testEditor.setSelection("end");
  return testEditor;
};

test("buildInputRulesPlugin calls an EnterInputRule's handler once per Enter", () => {
  const handler = vi.fn(() => null);
  const testEditor = testerWithRules([
    new EnterInputRule(/l(o!)!\n$/u, handler),
  ]);
  const { state } = testEditor;
  testEditor.type("{Enter}");

  expect(handler).toHaveBeenCalledExactlyOnceWith(
    state,
    expect.arrayContaining(["lo!!\n", "o!"]),
    4,
    8,
    "\n",
  );
  expect(testEditor.doc).toEqualProseMirrorNode(
    doc(paragraph("Hello!!"), paragraph()),
  );
});

test("buildInputRulesPlugin applies an EnterInputRule from another copy of the package on Enter", () => {
  // Stands in for a rule built by another copy, which only shares the registered symbol
  const rule = new InputRule(/!!\n$/u, (state, _, start, end) =>
    state.tr.insertText("‼", start, end),
  );
  Object.defineProperty(
    rule,
    Symbol.for("prosemirror-unified.EnterInputRule"),
    {
      value: true,
    },
  );
  const testEditor = testerWithRules([rule]);
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("Hello‼")));
});

test("buildInputRulesPlugin applies an EnterInputRule on Enter the same way as to typed text", () => {
  const handler = vi.fn(() => null);
  // Doesn't apply inside a code mark
  const testEditor = testerWithRules(
    [new EnterInputRule(/!!\n$/u, handler, { inCodeMark: false })],
    doc(paragraph(code("Hello!!"))),
  );
  testEditor.type("{Enter}");

  expect(handler).not.toHaveBeenCalled();
});

test("buildInputRulesPlugin doesn't apply input rules on Enter outside a textblock", () => {
  const enterHandler = vi.fn(() => null);
  const otherHandler = vi.fn(() => null);
  const testEditor = testerWithRules([
    new EnterInputRule(/\n$/u, enterHandler),
    new InputRule(/\n$/u, otherHandler),
  ]);
  testEditor.setSelection("all");
  testEditor.type("{Enter}");

  expect(enterHandler).not.toHaveBeenCalled();
  expect(otherHandler).not.toHaveBeenCalled();
});

test("buildInputRulesPlugin leaves Enter on a selected inline node to the keymaps", () => {
  const schemaWithImage = new Schema<string, string>({
    nodes: {
      doc: { content: "paragraph+" },
      image: {
        group: "inline",
        inline: true,
        toDOM: (): DOMOutputSpec => ["img"],
      },
      paragraph: {
        content: "inline*",
        toDOM: (): DOMOutputSpec => ["p", 0],
      },
      text: { group: "inline" },
    },
  });
  const {
    doc: imageDoc,
    image,
    paragraph: imageParagraph,
  } = builders(schemaWithImage);
  const enterHandler = vi.fn(() => null);
  const otherHandler = vi.fn(() => null);
  const enterCommand = vi.fn(() => true);
  const extension = new (class extends MockNodeExtension<{ type: "x" }> {
    public override proseMirrorInputRules(): Array<InputRule> {
      return [
        new EnterInputRule(/\n$/u, enterHandler),
        new InputRule(/\n$/u, otherHandler),
      ];
    }
  })();
  const testEditor = renderProseMirror(imageDoc(imageParagraph("a", image())), {
    editorProps: {
      plugins: [
        buildInputRulesPlugin(
          new ExtensionManager([extension]),
          schemaWithImage,
        ),
        keymap({ Enter: enterCommand }),
      ],
    },
  });
  testEditor.command((state, dispatch): boolean => {
    dispatch?.(state.tr.setSelection(NodeSelection.create(state.doc, 2)));
    return true;
  });
  testEditor.type("{Enter}");

  expect(enterHandler).not.toHaveBeenCalled();
  expect(otherHandler).not.toHaveBeenCalled();
  expect(enterCommand).toHaveBeenCalledTimes(1);
});

test("buildInputRulesPlugin keeps a plain rule applied on Enter undoable without inserting a line ending", () => {
  const manager = new ExtensionManager([new BoldInputRuleExtension()]);
  // Without the base keymap, nothing handles Enter after the rule, which
  // would otherwise discard its undo record.
  const testEditor = renderProseMirror(doc(paragraph()), {
    editorProps: { plugins: [buildInputRulesPlugin(manager, schemaWithBold)] },
  });
  testEditor.setSelection("end");
  testEditor.type("Hello <b>World</b>");
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(
    doc(paragraph("Hello ", bold("World"))),
  );
  expect(testEditor.command(undoInputRule)).toBe(true);
  expect(testEditor.doc).toEqualProseMirrorNode(
    doc(paragraph(schemaWithBold.text("Hello <b>World</b>"))),
  );
});

test("buildInputRulesPlugin doesn't apply input rules on Enter across textblocks", () => {
  const enterHandler = vi.fn(() => null);
  const otherHandler = vi.fn(() => null);
  const testEditor = testerWithRules(
    [
      new EnterInputRule(/!!\n$/u, enterHandler),
      new InputRule(/!!\n$/u, otherHandler),
    ],
    doc(paragraph("Hello!!"), paragraph("World")),
  );
  // From the end of the first paragraph to after "Wo"
  testEditor.setSelection({ anchor: 8, head: 12 });
  testEditor.type("{Enter}");

  expect(enterHandler).not.toHaveBeenCalled();
  expect(otherHandler).not.toHaveBeenCalled();
  expect(testEditor.doc).toEqualProseMirrorNode(
    doc(paragraph("Hello!!"), paragraph("rld")),
  );
});

test("buildInputRulesPlugin doesn't insert the line ending when a string handler with a capture group applies on Enter", () => {
  const testEditor = testerWithRules(
    [new InputRule(/(\(c\))\s$/u, "©")],
    doc(paragraph()),
  );
  testEditor.type("a (c)");
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(
    doc(paragraph("a ©"), paragraph()),
  );
});

test("buildInputRulesPlugin still inserts the typed character after a string handler's capture group", () => {
  const testEditor = testerWithRules(
    [new InputRule(/(\(c\))\s$/u, "©")],
    doc(paragraph()),
  );
  testEditor.type("a (c) ");

  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("a © ")));
});

test("buildInputRulesPlugin undoes a string handler applied on Enter without inserting a line ending", () => {
  const testEditor = testerWithRules(
    [new InputRule(/(\(c\))\s$/u, "©")],
    doc(paragraph()),
    { withBaseKeymap: false },
  );
  testEditor.type("a (c)");
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("a ©")));
  expect(testEditor.command(undoInputRule)).toBe(true);
  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("a (c)")));
});

test("buildInputRulesPlugin keeps a line ending already in the document before the cursor on Enter", () => {
  const testEditor = testerWithRules(
    [
      new InputRule(/\n\n$/u, (state, _, start, end) =>
        state.tr.addMark(start, end, schemaWithBold.marks["bold"].create()),
      ),
    ],
    doc(paragraph("a\n")),
  );
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(
    doc(paragraph("a", bold("\n")), paragraph()),
  );
});

test("buildInputRulesPlugin keeps a line ending already in the document before the cursor when a rule applied on Enter replaces text before it", () => {
  const testEditor = testerWithRules(
    [
      // Replaces only the "b", the line ending after it stays where it is
      new InputRule(/b\n\n$/u, (state, _, start) =>
        state.tr.insertText("BB", start, start + 1),
      ),
    ],
    doc(paragraph("ab\n")),
    { withBaseKeymap: false },
  );
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("aBB\n")));
});

test("buildInputRulesPlugin keeps a line ending inserted by an EnterInputRule", () => {
  const testEditor = testerWithRules([
    new EnterInputRule(/!!\n$/u, (state, _, start, end) =>
      state.tr.insertText("!\n", start, end),
    ),
  ]);
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("Hello!\n")));
});

test("buildInputRulesPlugin keeps the stored marks a rule applied on Enter sets", () => {
  const boldMark = schemaWithBold.marks["bold"].create();
  const testEditor = testerWithRules(
    [
      new InputRule(/!!\n$/u, (state, _, start, end) =>
        state.tr.insertText("‼\n", start, end).setStoredMarks([boldMark]),
      ),
    ],
    doc(paragraph("Hello!!")),
    { withBaseKeymap: false },
  );
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(doc(paragraph("Hello‼")));
  expect(testEditor.state.storedMarks).toStrictEqual([boldMark]);
});

test("buildInputRulesPlugin keeps an inline leaf node whose leaf text is a line ending, inserted by a rule applied on Enter", () => {
  const schemaWithHardBreak = new Schema<string, string>({
    nodes: {
      doc: { content: "paragraph+" },
      hardBreak: {
        group: "inline",
        inline: true,
        leafText: (): string => "\n",
        toDOM: (): DOMOutputSpec => ["br"],
      },
      paragraph: {
        content: "inline*",
        toDOM: (): DOMOutputSpec => ["p", 0],
      },
      text: { group: "inline" },
    },
  });
  const {
    doc: hbDoc,
    hardBreak,
    paragraph: hbParagraph,
  } = builders(schemaWithHardBreak);
  const extension = new (class extends MockNodeExtension<{ type: "x" }> {
    public override proseMirrorInputRules(): Array<InputRule> {
      return [
        new InputRule(/ {2}\n$/u, (state, _, start, end) =>
          state.tr.replaceWith(
            start,
            end,
            schemaWithHardBreak.nodes["hardBreak"].create(),
          ),
        ),
      ];
    }
  })();
  const testEditor = renderProseMirror(hbDoc(hbParagraph("a  ")), {
    editorProps: {
      plugins: [
        buildInputRulesPlugin(
          new ExtensionManager([extension]),
          schemaWithHardBreak,
        ),
      ],
    },
  });
  testEditor.setSelection("end");
  testEditor.type("{Enter}");

  expect(testEditor.doc).toEqualProseMirrorNode(
    hbDoc(hbParagraph("a", hardBreak())),
  );
});

// Runs the plugin's handleTextInput as typing `text` over `from` to `to` of a
// paragraph with `content`, with the cursor at its end
const runPluginTextInput = (
  content: Array<ProseMirrorNode | string>,
  from: number,
  to: number,
  text: string,
): { dispatch: Mock; handled: boolean } => {
  const manager = new ExtensionManager([new BoldInputRuleExtension()]);
  const plugin = buildInputRulesPlugin(manager, schemaWithBold);
  const initialDoc = doc(paragraph(...content));
  const state = EditorState.create({
    doc: initialDoc,
    plugins: [plugin],
    selection: TextSelection.atEnd(initialDoc),
  });
  const dispatch = vi.fn();
  const handled = plugin.props.handleTextInput?.call(
    plugin,
    { composing: false, dispatch, state } as unknown as EditorView,
    from,
    to,
    text,
    () => state.tr,
  );
  return { dispatch, handled: handled === true };
};

test("buildInputRulesPlugin lets a MarkInputRule apply to the range typed text replaces", () => {
  // "d</b> " replaces "XYZ", although the cursor is after it
  const { dispatch, handled } = runPluginTextInput(
    [schemaWithBold.text("<b>bolXYZ")],
    7,
    10,
    "d</b> ",
  );
  const tr = dispatch.mock.calls[0][0] as Transaction;

  expect(handled).toBe(true);
  expect(tr.doc).toEqualProseMirrorNode(doc(paragraph(bold("bold"), " ")));
});

test("buildInputRulesPlugin lets a MarkInputRule take the marks typed text replaces", () => {
  // "bc</b> " replaces "bc", whose start has the code mark, so ProseMirror
  // would type the closing delimiter in code, although the cursor is after
  // the plain "c"
  const { dispatch, handled } = runPluginTextInput(
    [schemaWithBold.text("x<b>a"), code("b"), "c"],
    6,
    8,
    "bc</b> ",
  );

  expect(handled).toBe(false);
  expect(dispatch).not.toHaveBeenCalled();
});
