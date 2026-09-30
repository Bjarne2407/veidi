// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Penguin, type PenguinPose } from "./penguin";

afterEach(cleanup);

const svg = () => document.querySelector("svg")!;

describe("Penguin", () => {
  it.each<PenguinPose>(["neutral", "happy", "encourage", "asleep", "cover"])(
    "renders the %s pose at the requested size",
    (pose) => {
      render(<Penguin pose={pose} size={96} />);
      expect(svg().getAttribute("data-pose")).toBe(pose);
      expect(svg().getAttribute("width")).toBe("96");
      expect(svg().getAttribute("viewBox")).toBe("0 0 100 100");
    },
  );

  it("puts the neutral pupils inside the eyes group", () => {
    render(<Penguin pose="neutral" size={96} />);
    expect(document.querySelectorAll(".pg-eyes > .pg-pupils")).toHaveLength(1);
    expect(document.querySelectorAll(".pg-pupils circle")).toHaveLength(4);
  });

  it("covers the eyes with both flippers and shows no pupils", () => {
    render(<Penguin pose="cover" size={96} />);
    expect(document.querySelector(".pg-pupils")).toBeNull();
    const arms = document.querySelectorAll("svg > g > path[d^='M23 58']");
    expect(arms).toHaveLength(1);
    expect(document.querySelectorAll("svg > g > g > path[d^='M23 58']")).toHaveLength(1);
  });

  it("waves only in encourage and sleeps only in asleep", () => {
    render(<Penguin pose="encourage" size={96} />);
    expect(document.querySelector(".pg-wave")).not.toBeNull();
    expect(document.querySelector(".pg-zz")).toBeNull();
    cleanup();
    render(<Penguin pose="asleep" size={96} />);
    expect(document.querySelectorAll(".pg-zz")).toHaveLength(2);
    expect(document.querySelector(".pg-wave")).toBeNull();
  });

  it("is hidden from assistive tech unless given a title", () => {
    const { unmount } = render(<Penguin pose="happy" size={52} />);
    expect(svg().getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByRole("img")).toBeNull();
    unmount();
    render(<Penguin pose="happy" size={52} title="Well done" />);
    expect(screen.getByRole("img", { name: "Well done" })).toBeTruthy();
  });
});
