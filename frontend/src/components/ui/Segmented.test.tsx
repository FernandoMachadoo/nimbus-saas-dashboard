import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import Segmented from "./Segmented";

const OPTIONS = [
  { value: "a", label: "Um" },
  { value: "b", label: "Dois" },
  { value: "c", label: "Três" },
];

function Harness({ onChange = () => {} }: { onChange?: (value: string) => void }) {
  const [value, setValue] = useState("a");
  return (
    <Segmented
      label="Opções"
      options={OPTIONS}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

const radio = (name: string) => screen.getByRole("radio", { name });

describe("Segmented", () => {
  it("é um radiogroup com um único ponto de tabulação", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByRole("radiogroup", { name: "Opções" })).toBeInTheDocument();
    expect(radio("Um")).toHaveAttribute("aria-checked", "true");
    expect(radio("Um")).toHaveAttribute("tabindex", "0");
    expect(radio("Dois")).toHaveAttribute("tabindex", "-1");
    await user.click(radio("Dois"));
    expect(radio("Dois")).toHaveAttribute("aria-checked", "true");
    expect(radio("Um")).toHaveAttribute("tabindex", "-1");
  });

  it.each([
    ["{ArrowRight}", "Dois"],
    ["{ArrowDown}", "Dois"],
    ["{ArrowLeft}", "Três"],
    ["{ArrowUp}", "Três"],
    ["{End}", "Três"],
  ])("%s seleciona e foca %s", async (key, label) => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.tab();
    await user.keyboard(key);
    expect(radio(label)).toHaveFocus();
    expect(radio(label)).toHaveAttribute("aria-checked", "true");
  });

  it("dá a volta no fim, Home volta ao início e outras teclas são ignoradas", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness onChange={onChange} />);
    await user.tab();
    await user.keyboard("{End}{ArrowRight}");
    expect(radio("Um")).toHaveFocus();
    await user.keyboard("{End}{Home}");
    expect(radio("Um")).toHaveFocus();
    onChange.mockClear();
    await user.keyboard("x");
    expect(onChange).not.toHaveBeenCalled();
  });
});
