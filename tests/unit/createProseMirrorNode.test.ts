import { Schema } from "prosemirror-model";
import { describe, expect, test, vi } from "vitest";

import { createProseMirrorNode } from "../../src/createProseMirrorNode";

describe("createProseMirrorNode works", () => {
  const schema = new Schema({
    marks: {},
    nodes: {
      doc: {},
      node1: {
        attrs: {
          attr1: { default: "attr1_default" },
        },
        content: "group1*",
      },
      node2: {
        group: "group1",
      },
      node3: {
        group: "group1",
      },
      node4: {},
      text: {},
    },
  });

  test("works with a basic node", () => {
    const result = createProseMirrorNode("node1", schema, []);

    expect(result).toHaveLength(1);
    expect(result[0].type.name).toBe("node1");
    expect(result[0].childCount).toBe(0);
    expect(result[0].attrs["attr1"]).toBe("attr1_default");
  });

  test("works with children", () => {
    const result = createProseMirrorNode("node1", schema, [
      schema.nodes.node2.create(),
      schema.nodes.node3.create(),
    ]);

    expect(result).toHaveLength(1);
    expect(result[0].type.name).toBe("node1");
    expect(result[0].childCount).toBe(2);
    expect(result[0].attrs["attr1"]).toBe("attr1_default");
  });

  test("works with attributes", () => {
    const result = createProseMirrorNode("node1", schema, [], {
      attr1: "value1",
    });

    expect(result).toHaveLength(1);
    expect(result[0].type.name).toBe("node1");
    expect(result[0].childCount).toBe(0);
    expect(result[0].attrs["attr1"]).toBe("value1");
  });

  test("warns and returns no nodes with invalid children", () => {
    // eslint-disable-next-line @typescript-eslint/no-empty-function -- Silencing the warning
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(
      createProseMirrorNode("node1", schema, [
        schema.nodes.node2.create(),
        schema.nodes.node4.create(),
      ]),
    ).toHaveLength(0);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      'Couldn\'t create a ProseMirror node of type "node1", its content "group1*" doesn\'t allow the children: node2, node4.',
    );
  });

  test("warns with children in a node without content", () => {
    // eslint-disable-next-line @typescript-eslint/no-empty-function -- Silencing the warning
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(
      createProseMirrorNode("node4", schema, [schema.nodes.node2.create()]),
    ).toHaveLength(0);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      'Couldn\'t create a ProseMirror node of type "node4", its content "" doesn\'t allow the children: node2.',
    );
  });

  test("works with invalid attributes", () => {
    const result = createProseMirrorNode("node1", schema, [], {
      attr2: "value1",
    });

    expect(result).toHaveLength(1);
    expect(result[0].type.name).toBe("node1");
    expect(result[0].childCount).toBe(0);
    expect(result[0].attrs["attr1"]).toBe("attr1_default");
  });

  test("works with null node", () => {
    expect(createProseMirrorNode(null, schema, [])).toHaveLength(0);
  });
});
