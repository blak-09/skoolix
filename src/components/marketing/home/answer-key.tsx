"use client";

import { motion } from "motion/react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";
/**
 * The four final answers on the real Class 10 maths page shown in the hero (shared with permission),
 * compared with the correct answers. The student got all four right.
 */
const ROWS = [
  { no: "1", prompt: "HCF (24, 18)", written: "6", key: "6", ok: true },
  { no: "1", prompt: "LCM (24, 18)", written: "72", key: "72", ok: true },
  { no: "2", prompt: "LCM (120, 144)", written: "720", key: "720", ok: true },
  { no: "2", prompt: "HCF (120, 144)", written: "24", key: "24", ok: true },
] as { no: string; prompt: string; written: string; key: string; ok: boolean }[];
const TOTAL = ROWS.filter((r) => r.ok).length;
const MAX = ROWS.length;

export interface AnswerKeyText {
  tableLabel: string;
  colQ: string;
  colWrote: string;
  colKey: string;
  colMark: string;
  right: string;
  wrong: string;
  note: string;
  total: string;
  tag: string;
}

const RED = "#D93A2B";
const INK = "#1F3A93";
/** Darker red for written words, so they pass the 4.5:1 contrast check on paper. */
const RED_TEXT = "#B3261E";

/** A red-pen tick or cross that draws itself when it scrolls into view. */
function PenMark({
  ok,
  delay,
  reduce,
}: {
  ok: boolean;
  delay: number;
  reduce: boolean;
}) {
  const paths = ok ? ["M6 20 L15 29 L34 6"] : ["M8 8 L30 30", "M30 8 L8 30"];
  return (
    <svg viewBox="0 0 40 36" className="size-9" aria-hidden>
      {paths.map((d, i) =>
        reduce ? (
          <path
            key={d}
            d={d}
            fill="none"
            stroke={RED}
            strokeWidth={3.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <motion.path
            key={d}
            d={d}
            fill="none"
            stroke={RED}
            strokeWidth={3.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{
              duration: 0.35,
              delay: delay + i * 0.25,
              ease: "easeOut",
            }}
          />
        ),
      )}
    </svg>
  );
}

/** Sample answers marked against a key, on a sheet of paper, in red pen. Made-up data. */
export function AnswerKeyTable({ text }: { text: AnswerKeyText }) {
  const reduce = useReducedMotionSafe();
  return (
    <figure className="relative rounded-2xl bg-s-paper p-4 text-[#2A3142] shadow-[0_30px_80px_-30px_rgb(0_0_0/0.7)] ring-1 ring-s-border sm:p-6">
      <figcaption className="absolute -top-3 left-4 rounded-full bg-[#FFB347] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#070D1B]">
        {text.tag}
      </figcaption>
      <table className="w-full text-left text-base">
        <caption className="sr-only">{text.tableLabel}</caption>
        <thead>
          <tr className="border-b-2 border-[#9DB7D8] text-sm font-semibold uppercase tracking-wider text-[#4A5468]">
            <th scope="col" className="py-2 pr-2">
              {text.colQ}
            </th>
            <th scope="col" className="py-2 pr-2">
              {text.colWrote}
            </th>
            <th scope="col" className="py-2 pr-2">
              {text.colKey}
            </th>
            <th scope="col" className="py-2 text-center">
              {text.colMark}
            </th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((q, i) => (
            <tr key={q.prompt} className="border-b border-[#9DB7D8]/70 align-top">
              <th scope="row" className="py-3 pr-2 font-semibold">
                Q{q.no}
                <span className="block whitespace-nowrap font-mono text-xs font-normal sm:text-sm text-[#4A5468]">
                  {q.prompt}
                </span>
              </th>
              <td className="py-2 pr-2">
                <span
                  className="font-hand text-[1.7rem] leading-none"
                  style={{ color: INK }}
                >
                  {q.written}
                </span>
                {!q.ok && (
                  <span
                    className="mt-1 block font-hand text-xl leading-tight"
                    style={{ color: RED_TEXT }}
                  >
                    {text.note}
                  </span>
                )}
              </td>
              <td className="py-3 pr-2 font-mono font-semibold">{q.key}</td>
              <td className="py-1.5">
                <span className="flex justify-center">
                  <PenMark ok={q.ok} delay={0.2 + i * 0.3} reduce={reduce} />
                </span>
                <span className="sr-only">
                  {q.ok ? text.right : text.wrong}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 flex items-center justify-end gap-3 font-semibold">
        {text.total}
        <span
          className="relative grid h-14 w-20 place-items-center font-hand text-3xl"
          style={{ color: RED_TEXT }}
        >
          {TOTAL}/{MAX}
          <svg
            viewBox="0 0 80 56"
            className="absolute inset-0 size-full"
            aria-hidden
          >
            {reduce ? (
              <ellipse
                cx="40"
                cy="28"
                rx="36"
                ry="23"
                fill="none"
                stroke={RED}
                strokeWidth="2.6"
              />
            ) : (
              <motion.ellipse
                cx="40"
                cy="28"
                rx="36"
                ry="23"
                fill="none"
                stroke={RED}
                strokeWidth="2.6"
                initial={{ pathLength: 0 }}
                whileInView={{ pathLength: 1 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.6,
                  delay: 0.2 + ROWS.length * 0.3,
                }}
              />
            )}
          </svg>
        </span>
      </p>
    </figure>
  );
}
