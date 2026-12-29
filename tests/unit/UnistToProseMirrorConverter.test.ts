import type { Node as UnistNode } from "unist";

import { type Mark, Schema } from "prosemirror-model";
import { expect, test, vi } from "vitest";

import { createProseMirrorNode } from "../../src/createProseMirrorNode";
import { ExtensionManager } from "../../src/ExtensionManager";
import { UnistToProseMirrorConverter } from "../../src/UnistToProseMirrorConverter";
import { MockSyntaxExtension } from "../mocks/MockSyntaxExtension";

vi.mock("../../src/ExtensionManager");
vi.mock("../../src/SyntaxExtension");

/* eslint-disable @typescript-eslint/no-empty-function, no-console -- Testing console output */

test("Converts basic document", () => {
  const schema = new Schema<string, string>({
    nodes: {
      doc: {},
      text: {},
    },
  });
  const rootProseMirrorNode = schema.nodes["doc"].create({}, []);

  const docExtension = vi.mocked(new MockSyntaxExtension());
  docExtension.unistToProseMirrorTest.mockReturnValueOnce(true);
  docExtension.unistNodeToProseMirrorNodes.mockReturnValueOnce([
    rootProseMirrorNode,
  ]);

  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([docExtension]);

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const rootUnistNode = { children: [], type: "root" };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(converter.convert(rootUnistNode)).toBe(rootProseMirrorNode);
  expect(docExtension.unistToProseMirrorTest).toHaveBeenCalledWith(
    rootUnistNode,
  );
  expect(docExtension.unistNodeToProseMirrorNodes).toHaveBeenCalledWith(
    rootUnistNode,
    schema,
    [],
    {},
  );
  expect(console.warn).not.toHaveBeenCalled();
});

test("Converts a document with children", () => {
  const schema = new Schema<string, string>({
    nodes: {
      doc: {
        content: "text*",
      },
      text: {},
    },
  });
  const textProseMirrorNode = schema.text("Hello World!");
  const rootProseMirrorNode = schema.nodes["doc"].create({}, [
    textProseMirrorNode,
  ]);

  const textExtension = vi.mocked(new MockSyntaxExtension());
  textExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "text",
  );
  textExtension.unistNodeToProseMirrorNodes.mockReturnValueOnce([
    textProseMirrorNode,
  ]);

  const docExtension = vi.mocked(new MockSyntaxExtension());
  docExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "root",
  );
  docExtension.unistNodeToProseMirrorNodes.mockReturnValueOnce([
    rootProseMirrorNode,
  ]);

  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([docExtension, textExtension]);

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const textUnistNode = { type: "text", value: "Hello World!" };
  const rootUnistNode = { children: [textUnistNode], type: "root" };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(converter.convert(rootUnistNode)).toBe(rootProseMirrorNode);
  expect(textExtension.unistToProseMirrorTest).toHaveBeenCalledWith(
    textUnistNode,
  );
  expect(textExtension.unistNodeToProseMirrorNodes).toHaveBeenCalledWith(
    textUnistNode,
    schema,
    [],
    {},
  );
  expect(docExtension.unistToProseMirrorTest).toHaveBeenCalledWith(
    rootUnistNode,
  );
  expect(docExtension.unistNodeToProseMirrorNodes).toHaveBeenCalledWith(
    rootUnistNode,
    schema,
    [textProseMirrorNode],
    {},
  );
  expect(console.warn).not.toHaveBeenCalled();
});

test("Converts a document with children of multiple types", () => {
  const schema = new Schema<string, string>({
    nodes: {
      doc: {
        content: "groupOne*",
      },
      text: {},
      typeOne: {
        group: "groupOne",
      },
      typeThree: {
        group: "groupOne",
      },
      typeTwo: {
        group: "groupOne",
      },
    },
  });
  const typeOneProseMirrorNode = schema.nodes["typeOne"].create({}, []);
  const typeTwoProseMirrorNode = schema.nodes["typeTwo"].create({}, []);
  const rootProseMirrorNode = schema.nodes["doc"].create({}, [
    typeOneProseMirrorNode,
    typeTwoProseMirrorNode,
  ]);

  const typeOneExtension = vi.mocked(new MockSyntaxExtension());
  typeOneExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "one",
  );
  typeOneExtension.unistNodeToProseMirrorNodes.mockReturnValueOnce([
    typeOneProseMirrorNode,
  ]);

  const typeTwoExtension = vi.mocked(new MockSyntaxExtension());
  typeTwoExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "two",
  );
  typeTwoExtension.unistNodeToProseMirrorNodes.mockReturnValueOnce([
    typeTwoProseMirrorNode,
  ]);

  const typeThreeExtension = vi.mocked(new MockSyntaxExtension());
  typeThreeExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "three",
  );

  const docExtension = vi.mocked(new MockSyntaxExtension());
  docExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "root",
  );
  docExtension.unistNodeToProseMirrorNodes.mockReturnValueOnce([
    rootProseMirrorNode,
  ]);

  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([
    docExtension,
    typeOneExtension,
    typeTwoExtension,
    typeThreeExtension,
  ]);

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const typeOneUnistNode = { type: "one" };
  const typeTwoUnistNode = { type: "two" };
  const rootUnistNode = {
    children: [typeOneUnistNode, typeTwoUnistNode],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(converter.convert(rootUnistNode)).toBe(rootProseMirrorNode);

  expect(typeOneExtension.unistToProseMirrorTest).toHaveBeenCalledWith(
    typeOneUnistNode,
  );
  expect(typeOneExtension.unistNodeToProseMirrorNodes).toHaveBeenCalledWith(
    typeOneUnistNode,
    schema,
    [],
    {},
  );

  expect(typeTwoExtension.unistToProseMirrorTest).toHaveBeenCalledWith(
    typeTwoUnistNode,
  );
  expect(typeTwoExtension.unistNodeToProseMirrorNodes).toHaveBeenCalledWith(
    typeTwoUnistNode,
    schema,
    [],
    {},
  );

  expect(typeThreeExtension.unistNodeToProseMirrorNodes).not.toHaveBeenCalled();

  expect(docExtension.unistToProseMirrorTest).toHaveBeenCalledWith(
    rootUnistNode,
  );
  expect(docExtension.unistNodeToProseMirrorNodes).toHaveBeenCalledWith(
    rootUnistNode,
    schema,
    [typeOneProseMirrorNode, typeTwoProseMirrorNode],
    {},
  );
  expect(console.warn).not.toHaveBeenCalled();
});

test("Fails gracefully on no root converter", () => {
  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([]);

  const schema = new Schema<string, string>({ nodes: { doc: {}, text: {} } });

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const rootUnistNode = { children: [], type: "root" };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(() => converter.convert(rootUnistNode)).toThrow(
    "Couldn't find any way to convert the root unist node.",
  );
  expect(console.warn).toHaveBeenCalledWith(
    'Couldn\'t find any way to convert unist node of type "root" to a ProseMirror node.',
  );
});

test("Converts a document with invalid children", () => {
  const schema = new Schema<string, string>({
    nodes: {
      doc: {
        content: "groupOne*",
      },
      text: {},
      typeOne: {
        group: "groupOne",
      },
      typeTwo: {
        group: "groupOne",
      },
    },
  });
  const typeOneProseMirrorNode = schema.nodes["typeOne"].create({}, []);
  const typeTwoProseMirrorNode = schema.nodes["typeTwo"].create({}, []);
  const rootProseMirrorNode = schema.nodes["doc"].create({}, [
    typeOneProseMirrorNode,
    typeTwoProseMirrorNode,
  ]);

  const typeOneExtension = vi.mocked(new MockSyntaxExtension());
  typeOneExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "one",
  );
  typeOneExtension.unistNodeToProseMirrorNodes.mockReturnValueOnce([
    typeOneProseMirrorNode,
  ]);

  const docExtension = vi.mocked(new MockSyntaxExtension());
  docExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "root",
  );
  docExtension.unistNodeToProseMirrorNodes.mockReturnValueOnce([
    rootProseMirrorNode,
  ]);

  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([docExtension, typeOneExtension]);

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const typeOneUnistNode = { type: "one" };
  const typeTwoUnistNode = { type: "two" };
  const rootUnistNode = {
    children: [typeOneUnistNode, typeTwoUnistNode],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(converter.convert(rootUnistNode)).toBe(rootProseMirrorNode);

  expect(typeOneExtension.unistToProseMirrorTest).toHaveBeenCalledWith(
    typeOneUnistNode,
  );
  expect(typeOneExtension.unistNodeToProseMirrorNodes).toHaveBeenCalledWith(
    typeOneUnistNode,
    schema,
    [],
    {},
  );

  expect(docExtension.unistToProseMirrorTest).toHaveBeenCalledWith(
    rootUnistNode,
  );
  expect(docExtension.unistNodeToProseMirrorNodes).toHaveBeenCalledWith(
    rootUnistNode,
    schema,
    [typeOneProseMirrorNode],
    {},
  );
  expect(console.warn).toHaveBeenCalledWith(
    'Couldn\'t find any way to convert unist node of type "two" to a ProseMirror node.',
  );
});

test("Runs the post-conversion hook of every syntax extension", () => {
  expect.assertions(6);

  const schema = new Schema<string, string>({
    nodes: {
      doc: { content: "text*" },
      text: {},
    },
  });
  const textProseMirrorNode = schema.text("Hello World!");
  const rootProseMirrorNode = schema.nodes["doc"].create({}, [
    textProseMirrorNode,
  ]);

  const textExtension = vi.mocked(new MockSyntaxExtension());
  textExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "text",
  );
  textExtension.unistNodeToProseMirrorNodes.mockReturnValueOnce([
    textProseMirrorNode,
  ]);

  const docExtension = vi.mocked(new MockSyntaxExtension());
  docExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "root",
  );
  docExtension.unistNodeToProseMirrorNodes.mockReturnValueOnce([
    rootProseMirrorNode,
  ]);

  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([docExtension, textExtension]);

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const rootUnistNode = {
    children: [{ type: "text", value: "Hello World!" }],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  converter.convert(rootUnistNode);

  expect(docExtension.postUnistToProseMirrorHook).toHaveBeenCalledTimes(1);
  expect(docExtension.postUnistToProseMirrorHook).toHaveBeenCalledWith({});
  expect(textExtension.postUnistToProseMirrorHook).toHaveBeenCalledTimes(1);
  expect(textExtension.postUnistToProseMirrorHook).toHaveBeenCalledWith({});

  // The hooks only run once the whole tree has been converted.
  expect(
    textExtension.postUnistToProseMirrorHook.mock.invocationCallOrder[0],
  ).toBeGreaterThan(
    docExtension.unistNodeToProseMirrorNodes.mock.invocationCallOrder[0],
  );
  expect(console.warn).not.toHaveBeenCalled();
});

interface ReferenceContext extends Record<string, unknown> {
  definitions: Record<string, string>;
  marks: Record<string, Mark>;
}

test("Applies post-conversion hook changes to the converted document", () => {
  expect.assertions(4);

  const schema = new Schema<string, string>({
    marks: {
      link: { attrs: { href: { default: null } } },
    },
    nodes: {
      doc: { content: "text*" },
      text: {},
    },
  });

  // Mimics the reference/definition pattern: the mark is created with a
  // placeholder attribute that only the hook can fill in.
  const referenceExtension = vi.mocked(
    new MockSyntaxExtension<{ type: "reference" }, ReferenceContext>(),
  );
  referenceExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "reference",
  );
  referenceExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema, _convertedChildren, context) => {
      const mark = proseMirrorSchema.marks["link"].create({ href: null });
      context.marks ??= {};
      context.marks["ID"] = mark;
      return [proseMirrorSchema.text("Hello World!").mark([mark])];
    },
  );
  referenceExtension.postUnistToProseMirrorHook.mockImplementation(
    (context) => {
      for (const [id, mark] of Object.entries(context.marks ?? {})) {
        (mark.attrs as Record<string, unknown>)["href"] =
          context.definitions?.[id];
      }
    },
  );

  // The definition is only encountered after the reference that needs it.
  const definitionExtension = vi.mocked(
    new MockSyntaxExtension<{ type: "definition" }, ReferenceContext>(),
  );
  definitionExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "definition",
  );
  definitionExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, _proseMirrorSchema, _convertedChildren, context) => {
      context.definitions ??= {};
      context.definitions["ID"] = "https://example.com";
      return [];
    },
  );

  const docExtension = vi.mocked(new MockSyntaxExtension());
  docExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "root",
  );
  docExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema, convertedChildren) => [
      proseMirrorSchema.nodes["doc"].create({}, convertedChildren),
    ],
  );

  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([
    docExtension,
    referenceExtension,
    definitionExtension,
  ]);

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const rootUnistNode = {
    children: [{ type: "reference" }, { type: "definition" }],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  const converted = converter.convert(rootUnistNode);

  expect(converted.childCount).toBe(1);
  expect(converted.child(0).marks).toHaveLength(1);
  expect(converted.child(0).marks[0].attrs["href"]).toBe("https://example.com");
  expect(console.warn).not.toHaveBeenCalled();
});

test.each(["convert", "convertKeepingSource"])(
  "%s joins text whose marks become equal in a post-conversion hook",
  (method) => {
    const schema = new Schema({
      marks: { link: { attrs: { href: {} } } },
      nodes: {
        doc: { content: "paragraph+" },
        paragraph: { content: "text*" },
        text: {},
      },
    });
    const link = schema.mark("link", { href: "/u" });
    const reference = schema.mark("link", { href: null });
    const other = schema.mark("link", { href: "/v" });
    const paragraph = schema.node("paragraph", null, [
      schema.text("a", [link]),
      schema.text("b", [reference]),
      schema.text("c", [link]),
      schema.text("d", [other]),
    ]);
    const sibling = schema.node("paragraph", null, schema.text("e"));
    const doc = schema.node("doc", null, [paragraph, sibling]);

    const extension = vi.mocked(new MockSyntaxExtension());
    extension.unistToProseMirrorTest.mockReturnValue(true);
    extension.unistNodeToProseMirrorNodes.mockReturnValue([doc]);
    extension.postUnistToProseMirrorHook.mockImplementation(() => {
      (reference.attrs as Record<string, unknown>)["href"] = "/u";
    });
    const manager = vi.mocked(new ExtensionManager([]));
    manager.syntaxExtensions.mockReturnValue([extension]);
    const converter = new UnistToProseMirrorConverter(manager, schema);
    const root = { type: "root" };
    const result =
      method === "convert"
        ? converter.convert(root)
        : converter.convertKeepingSource(root, "");

    expect(result?.child(0).childCount).toBe(2);
    expect(result?.child(0).child(0)).toEqualProseMirrorNode(
      schema.text("abc", [link]),
    );
    expect(result?.child(0).child(1)).toBe(paragraph.child(3));
    expect(result?.child(1)).toBe(sibling);
    expect(paragraph.childCount).toBe(4);
  },
);

test("Shares a single context object with every extension", () => {
  expect.assertions(6);

  const schema = new Schema<string, string>({
    nodes: {
      doc: { content: "text*" },
      text: {},
    },
  });
  const contexts: Array<Partial<Record<string, unknown>>> = [];

  const textExtension = vi.mocked(new MockSyntaxExtension());
  textExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "text",
  );
  textExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema, _convertedChildren, context) => {
      contexts.push(context);
      return [proseMirrorSchema.text("Hello World!")];
    },
  );
  textExtension.postUnistToProseMirrorHook.mockImplementation((context) => {
    contexts.push(context);
  });

  const docExtension = vi.mocked(new MockSyntaxExtension());
  docExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "root",
  );
  docExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema, convertedChildren, context) => {
      contexts.push(context);
      return [proseMirrorSchema.nodes["doc"].create({}, convertedChildren)];
    },
  );
  docExtension.postUnistToProseMirrorHook.mockImplementation((context) => {
    contexts.push(context);
  });

  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([docExtension, textExtension]);

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const rootUnistNode = {
    children: [
      { type: "text", value: "Hello" },
      { type: "text", value: "World" },
    ],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  converter.convert(rootUnistNode);

  // Two text nodes, the root node and one hook per extension.
  expect(contexts).toHaveLength(5);

  for (const context of contexts) {
    expect(context).toBe(contexts[0]);
  }
});

test("Makes context changes visible to extensions converting later nodes", () => {
  expect.assertions(3);

  const schema = new Schema<string, string>({
    nodes: {
      doc: { content: "paragraph+" },
      paragraph: { content: "text*" },
      text: {},
    },
  });

  const writerExtension = vi.mocked(new MockSyntaxExtension());
  writerExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "writer",
  );
  writerExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema, _convertedChildren, context) => {
      (context as Record<string, unknown>)["value"] = "WRITTEN";
      return [proseMirrorSchema.text("writer")];
    },
  );

  // Snapshots are needed because the context is mutated further after the call.
  const readerSnapshots: Array<Record<string, unknown>> = [];
  const readerExtension = vi.mocked(new MockSyntaxExtension());
  readerExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "reader",
  );
  readerExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema, _convertedChildren, context) => {
      readerSnapshots.push({ ...context });
      return [proseMirrorSchema.text("reader")];
    },
  );

  const paragraphSnapshots: Array<Record<string, unknown>> = [];
  const paragraphExtension = vi.mocked(new MockSyntaxExtension());
  paragraphExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "paragraph",
  );
  paragraphExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema, convertedChildren, context) => {
      paragraphSnapshots.push({ ...context });
      return [
        proseMirrorSchema.nodes["paragraph"].create({}, convertedChildren),
      ];
    },
  );

  const docExtension = vi.mocked(new MockSyntaxExtension());
  docExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "root",
  );
  docExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema, convertedChildren) => [
      proseMirrorSchema.nodes["doc"].create({}, convertedChildren),
    ],
  );

  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([
    docExtension,
    paragraphExtension,
    writerExtension,
    readerExtension,
  ]);

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const rootUnistNode = {
    children: [
      { children: [{ type: "writer" }], type: "paragraph" },
      { children: [{ type: "reader" }], type: "paragraph" },
    ],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  converter.convert(rootUnistNode);

  // A parent sees what its own children wrote.
  expect(paragraphSnapshots[0]["value"]).toBe("WRITTEN");
  // A node sees what an earlier subtree wrote.
  expect(readerSnapshots[0]["value"]).toBe("WRITTEN");
  expect(console.warn).not.toHaveBeenCalled();
});

test("Starts every conversion with an empty context", () => {
  expect.assertions(3);

  const schema = new Schema<string, string>({
    nodes: {
      doc: {},
      text: {},
    },
  });

  const snapshots: Array<Record<string, unknown>> = [];
  const contexts: Array<Partial<Record<string, unknown>>> = [];
  const docExtension = vi.mocked(new MockSyntaxExtension());
  docExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "root",
  );
  docExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema, _convertedChildren, context) => {
      snapshots.push({ ...context });
      contexts.push(context);
      (context as Record<string, unknown>)["value"] = "WRITTEN";
      return [proseMirrorSchema.nodes["doc"].create({}, [])];
    },
  );

  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([docExtension]);

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const rootUnistNode = { children: [], type: "root" };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  converter.convert(rootUnistNode);
  converter.convert(rootUnistNode);

  expect(snapshots[0]).toStrictEqual({});
  // The second conversion must not see what the first one wrote.
  expect(snapshots[1]).toStrictEqual({});
  expect(contexts[1]).not.toBe(contexts[0]);
});

test("Converts a node that produces no ProseMirror nodes", () => {
  expect.assertions(4);

  const schema = new Schema<string, string>({
    nodes: {
      doc: { content: "text*" },
      text: {},
    },
  });

  // Mimics a definition: the node only records something in the context and
  // contributes nothing to the document itself.
  const definitionExtension = vi.mocked(new MockSyntaxExtension());
  definitionExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "definition",
  );
  definitionExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, _proseMirrorSchema, _convertedChildren, context) => {
      (context as Record<string, unknown>)["value"] = "WRITTEN";
      return [];
    },
  );

  const textExtension = vi.mocked(new MockSyntaxExtension());
  textExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "text",
  );
  textExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema) => [proseMirrorSchema.text("Hello World!")],
  );

  const docExtension = vi.mocked(new MockSyntaxExtension());
  docExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "root",
  );
  docExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema, convertedChildren) => [
      proseMirrorSchema.nodes["doc"].create({}, convertedChildren),
    ],
  );

  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([
    docExtension,
    definitionExtension,
    textExtension,
  ]);

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const rootUnistNode = {
    children: [{ type: "definition" }, { type: "text", value: "Hello World!" }],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  const converted = converter.convert(rootUnistNode);

  expect(converted.childCount).toBe(1);
  expect(converted.child(0).text).toBe("Hello World!");
  expect(definitionExtension.unistNodeToProseMirrorNodes).toHaveBeenCalledTimes(
    1,
  );
  // Converting to nothing is intentional and must not be reported.
  expect(console.warn).not.toHaveBeenCalled();
});

test("Converts a node into multiple ProseMirror nodes", () => {
  expect.assertions(4);

  const schema = new Schema<string, string>({
    nodes: {
      doc: { content: "text*" },
      text: {},
    },
  });

  const splittingExtension = vi.mocked(new MockSyntaxExtension());
  splittingExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "splitting",
  );
  splittingExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema) => [
      proseMirrorSchema.text("Hello "),
      proseMirrorSchema.text("World!"),
    ],
  );

  const docExtension = vi.mocked(new MockSyntaxExtension());
  docExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "root",
  );
  docExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema, convertedChildren) => [
      proseMirrorSchema.nodes["doc"].create({}, convertedChildren),
    ],
  );

  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([docExtension, splittingExtension]);

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const rootUnistNode = {
    children: [{ type: "splitting" }, { type: "splitting" }],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  const converted = converter.convert(rootUnistNode);

  // Both nodes of both children end up flattened into the parent.
  expect(
    docExtension.unistNodeToProseMirrorNodes.mock.calls[0][2],
  ).toHaveLength(4);
  expect(
    docExtension.unistNodeToProseMirrorNodes.mock.calls[0][2][1].text,
  ).toBe("World!");
  // ProseMirror joins the adjacent text nodes back together.
  expect(converted.textContent).toBe("Hello World!Hello World!");
  expect(console.warn).not.toHaveBeenCalled();
});

test("Warns when multiple extensions can convert a node", () => {
  expect.assertions(6);

  class AmbiguousExtension1<
    HandledUnistNode extends UnistNode,
  > extends MockSyntaxExtension<HandledUnistNode> {}
  class AmbiguousExtension2<
    HandledUnistNode extends UnistNode,
  > extends MockSyntaxExtension<HandledUnistNode> {}

  const schema = new Schema<string, string>({
    nodes: {
      doc: { content: "text*" },
      text: {},
    },
  });

  const extension1 = vi.mocked(new AmbiguousExtension1());
  extension1.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "ambiguous",
  );
  extension1.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema) => [proseMirrorSchema.text("first")],
  );

  const extension2 = vi.mocked(new AmbiguousExtension2());
  extension2.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "ambiguous",
  );
  extension2.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema) => [proseMirrorSchema.text("second")],
  );

  const docExtension = vi.mocked(new MockSyntaxExtension());
  docExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "root",
  );
  docExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_node, proseMirrorSchema, convertedChildren) => [
      proseMirrorSchema.nodes["doc"].create({}, convertedChildren),
    ],
  );

  const manager = vi.mocked(new ExtensionManager([]));
  manager.syntaxExtensions.mockReturnValue([
    docExtension,
    extension1,
    extension2,
  ]);

  const converter = new UnistToProseMirrorConverter(manager, schema);

  const rootUnistNode = {
    children: [{ type: "ambiguous" }, { type: "ambiguous" }],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  const converted = converter.convert(rootUnistNode);

  // The first matching extension wins.
  expect(converted.textContent).toBe("firstfirst");
  expect(extension1.unistNodeToProseMirrorNodes).toHaveBeenCalledTimes(2);
  expect(extension2.unistNodeToProseMirrorNodes).not.toHaveBeenCalled();
  // The warning is not deduplicated, so it is reported for every node.
  expect(console.warn).toHaveBeenCalledTimes(2);
  expect(console.warn).toHaveBeenCalledWith(
    'Multiple extensions (AmbiguousExtension1, AmbiguousExtension2) can convert the unist node of type "ambiguous" to a ProseMirror node, using AmbiguousExtension1.',
  );
  expect(extension2.unistToProseMirrorTest).toHaveBeenCalledTimes(3);
});

interface UnistText extends UnistNode {
  value: string;
}

const fallbackSchema = new Schema<string, string>({
  marks: { bold: {} },
  nodes: {
    blockquote: { content: "paragraph*" },
    box: { content: "paragraph*" },
    cell: { content: "paragraph" },
    doc: { content: "(paragraph | blockquote | box | cell)*" },
    paragraph: { content: "text*" },
    text: {},
  },
});

const fallbackConverter = (): {
  converter: UnistToProseMirrorConverter;
  extensions: Array<
    Pick<MockSyntaxExtension<UnistNode>, "postUnistToProseMirrorHook">
  >;
} => {
  const nodeExtension = (
    unistType: string,
    proseMirrorType: string,
  ): MockSyntaxExtension<UnistNode> => {
    const extension = vi.mocked(new MockSyntaxExtension());
    extension.unistToProseMirrorTest.mockImplementation(
      (node) => node.type === unistType,
    );
    extension.unistNodeToProseMirrorNodes.mockImplementation(
      (_, schema, children) =>
        createProseMirrorNode(proseMirrorType, schema, children),
    );
    return extension;
  };

  // Wraps its inline children in a paragraph of its own.
  const cellExtension = vi.mocked(new MockSyntaxExtension());
  cellExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "cell",
  );
  cellExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_, schema, children) => [
      schema.nodes["cell"].create(
        {},
        schema.nodes["paragraph"].create({}, children),
      ),
    ],
  );

  // Creates its node without checking the content.
  const boxExtension = vi.mocked(new MockSyntaxExtension());
  boxExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "box",
  );
  boxExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_, schema, children) => [schema.nodes["box"].create({}, children)],
  );

  const textExtension = vi.mocked(new MockSyntaxExtension<UnistText>());
  textExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "text",
  );
  textExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (node, schema) => [schema.text(node.value)],
  );

  const boldExtension = vi.mocked(new MockSyntaxExtension());
  boldExtension.unistToProseMirrorTest.mockImplementation(
    (node) => node.type === "bold",
  );
  boldExtension.unistNodeToProseMirrorNodes.mockImplementation(
    (_, schema, children) =>
      children.map((child) =>
        child.mark(schema.marks["bold"].create().addToSet(child.marks)),
      ),
  );

  const manager = vi.mocked(new ExtensionManager([]));
  const extensions = [
    nodeExtension("root", "doc"),
    nodeExtension("paragraph", "paragraph"),
    nodeExtension("blockquote", "blockquote"),
    boxExtension,
    cellExtension,
    textExtension,
    boldExtension,
  ];
  manager.syntaxExtensions.mockReturnValue(extensions);
  return {
    converter: new UnistToProseMirrorConverter(manager, fallbackSchema),
    extensions,
  };
};

const at = (start: number, end: number): UnistNode["position"] => ({
  end: { column: end + 1, line: 1, offset: end },
  start: { column: start + 1, line: 1, offset: start },
});

test("Keeps the source text of an unconvertible inline node", () => {
  const { converter } = fallbackConverter();
  const rootUnistNode = {
    children: [
      {
        children: [
          { type: "text", value: "Hello " },
          { children: [], position: at(6, 13), type: "unknown" },
          { type: "text", value: "!" },
        ],
        type: "paragraph",
      },
    ],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(
    converter.convertKeepingSource(rootUnistNode, "Hello {World}!")?.toJSON(),
  ).toStrictEqual(
    fallbackSchema.nodes["doc"]
      .create({}, [
        fallbackSchema.nodes["paragraph"].create(
          {},
          fallbackSchema.text("Hello {World}!"),
        ),
      ])
      .toJSON(),
  );
  expect(console.warn).not.toHaveBeenCalled();
});

test("Keeps the source text of an unconvertible node inside an inline node", () => {
  const { converter } = fallbackConverter();
  const rootUnistNode = {
    children: [
      {
        children: [
          {
            children: [{ position: at(0, 7), type: "unknown" }],
            type: "bold",
          },
        ],
        type: "paragraph",
      },
    ],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(
    converter.convertKeepingSource(rootUnistNode, "{World}")?.toJSON(),
  ).toStrictEqual(
    fallbackSchema.nodes["doc"]
      .create({}, [
        fallbackSchema.nodes["paragraph"].create(
          {},
          fallbackSchema.text("{World}", [
            fallbackSchema.marks["bold"].create(),
          ]),
        ),
      ])
      .toJSON(),
  );
  expect(console.warn).not.toHaveBeenCalled();
});

test("Keeps the source text of an unconvertible node wrapped by an extension", () => {
  const { converter } = fallbackConverter();
  const rootUnistNode = {
    children: [
      {
        children: [
          { type: "text", value: "Hello " },
          { position: at(6, 13), type: "unknown" },
        ],
        type: "cell",
      },
    ],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(
    converter.convertKeepingSource(rootUnistNode, "Hello {World}")?.toJSON(),
  ).toStrictEqual(
    fallbackSchema.nodes["doc"]
      .create({}, [
        fallbackSchema.nodes["cell"].create(
          {},
          fallbackSchema.nodes["paragraph"].create(
            {},
            fallbackSchema.text("Hello {World}"),
          ),
        ),
      ])
      .toJSON(),
  );
  expect(console.warn).not.toHaveBeenCalled();
});

test("Drops an unconvertible node with empty source text", () => {
  const { converter } = fallbackConverter();
  const rootUnistNode = {
    children: [
      {
        children: [
          { type: "text", value: "Hello" },
          { position: at(5, 5), type: "unknown" },
        ],
        type: "paragraph",
      },
    ],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(
    converter.convertKeepingSource(rootUnistNode, "Hello")?.toJSON(),
  ).toStrictEqual(
    fallbackSchema.nodes["doc"]
      .create({}, [
        fallbackSchema.nodes["paragraph"].create(
          {},
          fallbackSchema.text("Hello"),
        ),
      ])
      .toJSON(),
  );
  expect(console.warn).not.toHaveBeenCalled();
});

test("Gives up when the source text of an unconvertible node can't be placed", () => {
  const { converter } = fallbackConverter();
  const rootUnistNode = {
    children: [{ position: at(0, 7), type: "unknown" }],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(converter.convertKeepingSource(rootUnistNode, "{World}")).toBeNull();
  expect(console.warn).toHaveBeenCalledExactlyOnceWith(
    'Couldn\'t create a ProseMirror node of type "doc", its content "(paragraph | blockquote | box | cell)*" doesn\'t allow the children: text.',
  );
});

test("Gives up when the source text of a nested unconvertible node can't be placed", () => {
  const { converter } = fallbackConverter();
  const rootUnistNode = {
    children: [
      {
        children: [{ position: at(0, 7), type: "unknown" }],
        type: "blockquote",
      },
    ],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(converter.convertKeepingSource(rootUnistNode, "{World}")).toBeNull();
  expect(console.warn).toHaveBeenCalledExactlyOnceWith(
    'Couldn\'t create a ProseMirror node of type "blockquote", its content "paragraph*" doesn\'t allow the children: text.',
  );
});

test("Gives up when an extension places the source text where it isn't allowed", () => {
  const { converter } = fallbackConverter();
  const rootUnistNode = {
    children: [
      {
        children: [{ position: at(0, 7), type: "unknown" }],
        type: "box",
      },
    ],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(converter.convertKeepingSource(rootUnistNode, "{World}")).toBeNull();
  expect(console.warn).not.toHaveBeenCalled();
});

test("Gives up when the source text of an unconvertible node spans multiple lines", () => {
  const { converter } = fallbackConverter();
  const rootUnistNode = {
    children: [
      {
        children: [
          { type: "text", value: "Hello " },
          {
            position: {
              end: { column: 4, line: 2, offset: 13 },
              start: { column: 7, line: 1, offset: 6 },
            },
            type: "unknown",
          },
        ],
        type: "paragraph",
      },
    ],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(
    converter.convertKeepingSource(rootUnistNode, "Hello {Wor\nld}"),
  ).toBeNull();
  expect(console.warn).not.toHaveBeenCalled();
});

test("Runs the post-conversion hooks when giving up", () => {
  const { converter, extensions } = fallbackConverter();
  const rootUnistNode = {
    children: [{ position: at(0, 7), type: "unknown" }],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(converter.convertKeepingSource(rootUnistNode, "{World}")).toBeNull();

  for (const extension of extensions) {
    expect(extension.postUnistToProseMirrorHook).toHaveBeenCalledTimes(1);
  }
});

test("Gives up when the root node is unconvertible, even with its source text", () => {
  const { converter } = fallbackConverter();
  const rootUnistNode = { position: at(0, 7), type: "unknown" };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(converter.convertKeepingSource(rootUnistNode, "{World}")).toBeNull();
  expect(console.warn).not.toHaveBeenCalled();
});

test("Drops an unconvertible node without a position", () => {
  const { converter } = fallbackConverter();
  const rootUnistNode = {
    children: [{ children: [{ type: "unknown" }], type: "paragraph" }],
    type: "root",
  };

  vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(
    converter.convertKeepingSource(rootUnistNode, "{World}")?.toJSON(),
  ).toStrictEqual(
    fallbackSchema.nodes["doc"]
      .create({}, [fallbackSchema.nodes["paragraph"].create()])
      .toJSON(),
  );
  expect(console.warn).toHaveBeenCalledWith(
    'Couldn\'t find any way to convert unist node of type "unknown" to a ProseMirror node.',
  );
});

/* eslint-enable */
