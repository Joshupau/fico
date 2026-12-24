"use client";

// The tracker's talent tree: four branches, one per tracking habit, grown with the point each finished
// day of quests gives. Rules in utils/talents.ts. The tree is drawn like a game's skill web: a crest in
// the middle, the branches out to the corners, learned nodes lit in their branch's color.

import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import toast from "react-hot-toast";
import { Gate, Shell } from "@/ionic-pages/PetPage";
import { usePetGame } from "@/hooks/use-pet-game";
import { PET_KEY, savePet } from "@/queries/user/pet/pet";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";
import {
  NO_SPEND_PER_WEEK,
  XP_PER_CHEST,
  type PetFacts,
  type PetRow,
  type PetState,
} from "@/utils/pet";
import { challengeFor } from "@/utils/quests";
import { FED_BONUS } from "@/utils/battle";
import {
  BRANCHES,
  START_POINTS,
  TALENTS,
  TOTAL_COST,
  branchOpen,
  nodeState,
  takeTalent,
  type Branch,
  type Habits,
  type NodeState,
  type TalentNode,
} from "@/utils/talents";

const today = () => format(new Date(), "yyyy-MM-dd");

export default function TalentsPage() {
  const game = usePetGame();
  return (
    <Shell eyebrow="Tracker" title="Talent tree" guide="talents">
      <Gate game={game}>
        {(state) =>
          game.pet ? (
            <Tree state={state} pet={game.pet} facts={game.facts} />
          ) : null
        }
      </Gate>
    </Shell>
  );
}

// --- layout ----------------------------------------------------------------------------------------

/** Each branch heads for a corner; its nodes zigzag outward. */
const ANGLE: Record<Branch["id"], number> = {
  scribe: -135,
  planner: -45,
  keeper: 45,
  saver: 135,
};
const R0 = 74;
const STEP = 50;
const SIZE = 330;

function spot(n: TalentNode): { x: number; y: number } {
  const i = Number(n.id.slice(1)) - 1;
  const a =
    ((ANGLE[n.branch] + (i % 2 ? 11 : -11) * (i === 4 ? 0 : 1)) * Math.PI) /
    180;
  const r = R0 + i * STEP;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

/** An octagon, the shape of a node, with corners on whole pixels. */
const octagon = (x: number, y: number, r: number) => {
  const k = Math.round(r * 0.42);
  return [
    [x - k, y - r],
    [x + k, y - r],
    [x + r, y - k],
    [x + r, y + k],
    [x + k, y + r],
    [x - k, y + r],
    [x - r, y + k],
    [x - r, y - k],
  ]
    .map(([a, b]) => `${Math.round(a)},${Math.round(b)}`)
    .join(" ");
};

// --- page ------------------------------------------------------------------------------------------

function Tree({
  state,
  pet,
  facts,
}: {
  state: PetState;
  pet: PetRow;
  facts: PetFacts;
}) {
  const queryClient = useQueryClient();
  const day = today();
  const habits: Habits = {
    hasBudget: state.earned.has("budget") || facts.hasBudget,
    hasBill: state.earned.has("bill") || facts.hasBillReminder,
    hasGoal: facts.hasGoal,
  };
  const realDays = useMemo(
    () => new Set([...facts.loggedDays, ...state.noSpend]),
    [facts.loggedDays, state.noSpend],
  );
  const { total, spent, free } = state.talent;
  const [picked, setPicked] = useState<string>(
    () =>
      TALENTS.find((t) => nodeState(t.id, pet.earned, free, habits) === "ready")
        ?.id ?? "s1",
  );
  const [busy, setBusy] = useState(false);
  const node = TALENTS.find((t) => t.id === picked)!;
  const branch = BRANCHES.find((b) => b.id === node.branch)!;
  const status = nodeState(node.id, pet.earned, free, habits);

  const learn = () => {
    const now = queryClient.getQueryData<PetRow | null>(PET_KEY) ?? pet;
    const add = takeTalent(node.id, now.earned, realDays, habits, day);
    if (!add || busy) return;
    setBusy(true);
    savePet(queryClient, { earned: { ...now.earned, ...add } })
      .then(() => {
        playSound("glow");
        toast.success(
          `${node.name} learned${node.title ? `. New title: ${node.title}` : ""}`,
          { duration: 3500 },
        );
      })
      .catch(() =>
        toast.error(
          "Could not learn that. Check your connection and try again.",
        ),
      )
      .finally(() => setBusy(false));
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <section
        aria-labelledby="tree-h"
        className="game-window overflow-hidden p-1.5"
      >
        <div className="bg-[#0E1524] p-3 text-[#E6ECF5]">
          <h2 id="tree-h" className="sr-only">
            Talent tree
          </h2>
          <div className="flex flex-wrap items-start justify-between gap-2 px-1">
            <div className="text-sm leading-snug">
              <p>
                <span className="text-[#E8C46A]">Points earned:</span>{" "}
                <span className="tabular-nums">{total}</span>
              </p>
              <p>
                <span className="text-[#E8C46A]">Points spent:</span>{" "}
                <span className="tabular-nums">
                  {spent}/{TOTAL_COST}
                </span>
              </p>
            </div>
            <p
              className={cn(
                "border-2 px-2 py-1 text-sm font-semibold",
                free
                  ? "game-bob border-[#E8C46A] text-[#E8C46A]"
                  : "border-[#3A4560] text-[#8C97AD]",
              )}
            >
              {free
                ? `${free} to spend`
                : "Finish today\u2019s quests for a point"}
            </p>
          </div>

          <svg
            viewBox={`${-SIZE} ${-SIZE} ${SIZE * 2} ${SIZE * 2}`}
            className="mx-auto mt-1 block w-full max-w-[34rem]"
            shapeRendering="crispEdges"
            role="group"
            aria-label="Talent tree nodes"
          >
            {/* Sector glow and dividers. */}
            {BRANCHES.map((b) => {
              const a = (ANGLE[b.id] * Math.PI) / 180;
              return (
                <circle
                  key={b.id}
                  cx={Math.cos(a) * 190}
                  cy={Math.sin(a) * 190}
                  r={150}
                  fill={b.color}
                  opacity={branchOpen(b.id, habits) ? 0.09 : 0.03}
                  shapeRendering="auto"
                />
              );
            })}
            <line
              x1={0}
              y1={-SIZE}
              x2={0}
              y2={SIZE}
              stroke="#2A3550"
              strokeWidth={2}
            />
            <line
              x1={-SIZE}
              y1={0}
              x2={SIZE}
              y2={0}
              stroke="#2A3550"
              strokeWidth={2}
            />

            {/* Links: crest to first node, then node to node. Lit once the far end is learned. */}
            {TALENTS.map((t) => {
              const to = spot(t);
              const from = t.after
                ? spot(TALENTS.find((x) => x.id === t.after)!)
                : { x: 0, y: 0 };
              const lit = nodeState(t.id, pet.earned, free, habits) === "taken";
              const color = BRANCHES.find((b) => b.id === t.branch)!.color;
              return (
                <line
                  key={`l-${t.id}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={lit ? color : "#4A5672"}
                  strokeWidth={lit ? 5 : 3}
                  shapeRendering="auto"
                />
              );
            })}

            {/* The crest. */}
            <polygon
              points={octagon(0, 0, 44)}
              fill="#1B2438"
              stroke="#E8C46A"
              strokeWidth={4}
            />
            <polygon
              points={octagon(0, 0, 30)}
              fill="none"
              stroke="#E8C46A"
              strokeWidth={2}
              opacity={0.6}
            />
            <text
              x={0}
              y={9}
              textAnchor="middle"
              fontSize={26}
              fill="#E8C46A"
              className="font-heading"
            >
              {spent}
            </text>

            {BRANCHES.map((b) => {
              const a = (ANGLE[b.id] * Math.PI) / 180;
              const x = Math.cos(a) > 0 ? SIZE - 8 : -SIZE + 8;
              const y = Math.sin(a) > 0 ? SIZE - 14 : -SIZE + 30;
              return (
                <text
                  key={`t-${b.id}`}
                  x={x}
                  y={y}
                  textAnchor={x < 0 ? "start" : "end"}
                  fontSize={20}
                  fill={branchOpen(b.id, habits) ? b.color : "#6B7690"}
                  className="font-heading"
                >
                  {b.name} · {b.habit}
                </text>
              );
            })}

            {TALENTS.map((t) => (
              <NodeShape
                key={t.id}
                node={t}
                status={nodeState(t.id, pet.earned, free, habits)}
                picked={t.id === picked}
                onPick={() => setPicked(t.id)}
              />
            ))}
          </svg>

          {/* The picked node. */}
          <div
            className="mt-2 border-2 border-[#3A4560] bg-[#141C2E] p-3"
            aria-live="polite"
          >
            <p
              className="text-xs font-semibold uppercase tracking-wide"
              style={{ color: branch.color }}
            >
              {branch.name} · {branch.habit} · {node.cost} point
              {node.cost > 1 ? "s" : ""}
            </p>
            <p className="mt-0.5 font-heading text-xl leading-tight">
              {node.name}
            </p>
            <p className="text-sm text-[#C4CCDB]">
              {node.text}
              {node.title ? `. Title: ${node.title}` : ""}
            </p>
            <div className="mt-3">
              <NodeAction
                node={node}
                branch={branch}
                status={status}
                free={free}
                open={branchOpen(node.branch, habits)}
                learned={pet.earned}
                busy={busy}
                onLearn={learn}
              />
            </div>
          </div>
        </div>
      </section>

      <aside className="grid content-start gap-4">
        <Panel title="Tracker stats">
          <Row k="Days logged" v={state.days} />
          <Row k="Streak" v={`${state.streak} · best ${state.best}`} />
          <Row k="Quests cleared" v={Math.max(0, total - START_POINTS)} />
          <Row k="Level" v={state.level} />
          {state.perks.titles.length > 0 && (
            <Row k="Titles" v={state.perks.titles.join(", ")} />
          )}
        </Panel>
        <Panel title="Perks">
          <Row
            k="Daily chest"
            v={`${XP_PER_CHEST + state.perks.chestXp} XP`}
            lit={state.perks.chestXp > 0}
          />
          <Row
            k="HP on logged days"
            v={`+${FED_BONUS + state.perks.fedHp}`}
            lit={state.perks.fedHp > 0}
          />
          <Row
            k="First-hit guard"
            v={state.perks.guard}
            lit={state.perks.guard > 0}
          />
          <Row
            k="Nothing-spent days"
            v={`${NO_SPEND_PER_WEEK + state.perks.restDays} a week`}
            lit={state.perks.restDays > 0}
          />
          <Row
            k="Streak shield"
            v={state.perks.shield ? "On" : "Off"}
            lit={state.perks.shield}
          />
          <Row
            k="Swap challenge"
            v={state.perks.reroll ? "On" : "Off"}
            lit={state.perks.reroll}
          />
          <Row
            k="Foe moves shown"
            v={state.perks.reveal ? 2 : 1}
            lit={state.perks.reveal}
          />
          {state.perks.preview && (
            <Row
              k="Tomorrow"
              v={
                challengeFor(
                  format(new Date(Date.now() + 86_400_000), "yyyy-MM-dd"),
                ).name
              }
              lit
            />
          )}
        </Panel>
        <p className="px-1 text-xs text-muted-foreground">
          One point for each day you finish both quests on Home: log something,
          then clear the day&apos;s challenge. Money never buys points.
        </p>
      </aside>
    </div>
  );
}

function NodeShape({
  node,
  status,
  picked,
  onPick,
}: {
  node: TalentNode;
  status: NodeState;
  picked: boolean;
  onPick: () => void;
}) {
  const { x, y } = spot(node);
  const color = BRANCHES.find((b) => b.id === node.branch)!.color;
  const r = node.title ? 21 : 16;
  const fill = status === "taken" ? color : "#141C2E";
  const stroke =
    status === "locked" ? "#56627E" : status === "ready" ? "#E8C46A" : color;
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${node.name}: ${node.text}. ${status === "taken" ? "Learned" : status === "ready" ? "Ready to learn" : "Locked"}`}
      aria-pressed={picked}
      onClick={onPick}
      onKeyDown={(e) =>
        (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPick())
      }
      className="cursor-pointer outline-none"
    >
      {/* A bigger, clear hit area than the shape. */}
      <circle cx={x} cy={y} r={r + 10} fill="transparent" />
      {status === "taken" && (
        <circle
          cx={x}
          cy={y}
          r={r + 9}
          fill={color}
          opacity={0.25}
          shapeRendering="auto"
        />
      )}
      {picked && (
        <polygon
          points={octagon(x, y, r + 7)}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={2}
          strokeDasharray="4 3"
        />
      )}
      <polygon
        points={octagon(x, y, r)}
        fill={fill}
        stroke={stroke}
        strokeWidth={status === "ready" ? 4 : 3}
        className={status === "ready" ? "game-bob" : undefined}
      />
      {status === "taken" && (
        <polygon
          points={octagon(x, y, Math.round(r * 0.45))}
          fill="#0E1524"
          opacity={0.35}
        />
      )}
    </g>
  );
}

function NodeAction({
  node,
  branch,
  status,
  free,
  open,
  learned,
  busy,
  onLearn,
}: {
  node: TalentNode;
  branch: Branch;
  status: NodeState;
  free: number;
  open: boolean;
  learned: Record<string, string>;
  busy: boolean;
  onLearn: () => void;
}) {
  if (status === "taken")
    return (
      <p className="text-sm font-semibold" style={{ color: branch.color }}>
        ✓ Learned
      </p>
    );
  if (status === "ready")
    return (
      <button
        type="button"
        onClick={onLearn}
        disabled={busy}
        className="h-11 w-full bg-[#E8C46A] text-base font-semibold text-[#0E1524] transition-transform duration-(--dur-press) active:scale-[0.97] disabled:opacity-60 sm:w-auto sm:px-6"
      >
        Learn · {node.cost} point{node.cost > 1 ? "s" : ""}
      </button>
    );
  if (!open)
    return (
      <Link
        to={branch.href}
        className="flex h-11 items-center text-sm font-semibold text-[#E8C46A] underline underline-offset-4"
      >
        {branch.lock} ▶
      </Link>
    );
  if (node.after && !(`talent:${node.after}` in learned))
    return (
      <p className="text-sm text-[#8C97AD]">
        Learn {TALENTS.find((t) => t.id === node.after)!.name} first.
      </p>
    );
  return (
    <p className="text-sm text-[#8C97AD]">
      Needs {node.cost - free} more point{node.cost - free > 1 ? "s" : ""}.{" "}
      <Link
        to="/dashboard"
        className="font-semibold text-[#E8C46A] underline underline-offset-4"
      >
        Today&apos;s quests ▶
      </Link>
    </p>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="game-window p-4">
      <h2 className="font-heading text-lg leading-tight text-foreground">
        {title}
      </h2>
      <dl className="mt-2 grid gap-1 text-sm">{children}</dl>
    </section>
  );
}

function Row({ k, v, lit }: { k: string; v: ReactNode; lit?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{k}</dt>
      <dd
        className={cn(
          "text-right font-semibold tabular-nums",
          lit ? "text-primary" : "text-foreground",
        )}
      >
        {v}
      </dd>
    </div>
  );
}
