import "./SceneFx.css";

export type EncounterKind = "normal" | "boss" | "first" | "ambush";

/**
 * エンカウントの 切りかえ演出（0.45秒）。
 * 光が はじけて、上下から 斜めの 幕が 閉じ、合わせ目に 光の すじが 走る。
 * ボスは 紫、不意打ちは 赤、先制は 金色の 光。
 */
export function EncounterWipe({ kind }: { kind: EncounterKind }) {
  return (
    <div className={`enc-wipe ${kind}`} aria-hidden>
      <i className="enc-burst" />
      <i className="enc-shard a" />
      <i className="enc-shard b" />
    </div>
  );
}
