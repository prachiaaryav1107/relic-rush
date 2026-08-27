import { useLocation } from "wouter";
import { CHARACTERS } from "@/game/characters";
import { GEARS, BOOSTS } from "@/game/mines";
import { BIOMES } from "@/game/biomes";
import { PACK_DEFS } from "@/game/packs";
import { DAILY_REWARDS } from "@/game/dailyRewards";
import { MISSION_POOL } from "@/game/missions";

/**
 * Standalone read-only "everything you need to know" page.
 *
 * Linked from the title screen via an "Info" button. Pulls all of its data
 * straight from the game's source-of-truth modules (CHARACTERS, GEARS,
 * BOOSTS, BIOMES, PACK_DEFS, DAILY_REWARDS, MISSION_POOL) so it stays in
 * sync as those evolve — there is intentionally no hand-curated copy that
 * could drift out of date.
 *
 * Pure documentation: no purchase buttons, no equip buttons. The title
 * screen still owns all interactive panels.
 */
export default function InfoPage() {
  const [, setLocation] = useLocation();

  return (
    <div
      style={{
        // Global CSS pins html/body/#root at height:100% with overflow:hidden
        // so the in-game canvas never scrolls. The compendium needs its own
        // scroll container — fill the viewport, scroll internally.
        position: "absolute",
        inset: 0,
        overflowY: "auto",
        overflowX: "hidden",
        WebkitOverflowScrolling: "touch",
        background:
          "radial-gradient(circle at 30% 20%, #2a1810 0%, #0a0604 65%)",
        color: "#eee",
        fontFamily: "'Segoe UI', sans-serif",
        padding: "32px 28px 80px",
      }}
    >
      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        {/* Header + back nav */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 22,
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div>
            <div
              style={{
                fontSize: 11,
                letterSpacing: 5,
                color: "#c4955a",
                textTransform: "uppercase",
                marginBottom: 4,
              }}
            >
              Compendium
            </div>
            <h1
              style={{
                fontSize: 34,
                fontWeight: 900,
                color: "#ffd700",
                margin: 0,
                letterSpacing: 2,
                textShadow: "0 0 22px rgba(255,215,0,0.45)",
              }}
            >
              Relic Rush · Info
            </h1>
            <div
              style={{
                fontSize: 12,
                color: "#9ec0c8",
                marginTop: 6,
                letterSpacing: 1,
              }}
            >
              Everything in the game, in one place.
            </div>
          </div>
          <button
            onClick={() => setLocation("/")}
            style={{
              background: "linear-gradient(135deg, #d4a96a, #8a6240)",
              color: "#fff",
              border: "2px solid rgba(255,215,0,0.55)",
              borderRadius: 12,
              padding: "12px 22px",
              fontSize: 13,
              fontWeight: 800,
              cursor: "pointer",
              letterSpacing: 3,
              textTransform: "uppercase",
              boxShadow: "0 0 22px rgba(255,215,0,0.25)",
            }}
          >
            ◄ Back to Game
          </button>
        </div>

        {/* Quick TOC */}
        <nav
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            marginBottom: 28,
            padding: "12px 14px",
            background: "rgba(20,12,6,0.6)",
            border: "1px solid rgba(212,169,106,0.25)",
            borderRadius: 12,
          }}
        >
          {[
            ["overview", "Overview"],
            ["controls", "Controls"],
            ["characters", "Characters"],
            ["gear", "Gear"],
            ["boosts", "Boosts"],
            ["biomes", "Biomes"],
            ["daily", "Daily Streak"],
            ["missions", "Missions"],
            ["packs", "Packs"],
          ].map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              style={{
                fontSize: 11,
                letterSpacing: 2,
                color: "#7ce0ff",
                textDecoration: "none",
                padding: "5px 10px",
                background: "rgba(124,224,255,0.08)",
                border: "1px solid rgba(124,224,255,0.3)",
                borderRadius: 6,
                textTransform: "uppercase",
                fontWeight: 700,
              }}
            >
              {label}
            </a>
          ))}
        </nav>

        {/* ── Overview ── */}
        <Section id="overview" title="Overview" kicker="The Pitch">
          <P>
            Relic Rush is an endless temple-runner. Sprint deeper into the ruins,
            grab relics for coins and gems, dodge traps, and chain checkpoints
            for milestone rewards. Every run is procedurally generated, so the
            biome sequence and obstacle layout are different each time.
          </P>
          <P>
            Coins and gems persist between runs. Spend coins to unlock
            characters from the roster. Mine ores to craft permanent gear and
            consumable boosts. Maintain a daily streak and clear daily missions
            for bonus rewards.
          </P>
        </Section>

        {/* ── Controls ── */}
        <Section id="controls" title="Controls" kicker="Three Schemes">
          <Grid>
            <InfoCard title="Keyboard" accent="#7ce0ff">
              <KV k="Lanes" v="A / D or ← / →" />
              <KV k="Jump" v="W or ↑ or Space" />
              <KV k="Slide" v="S or ↓" />
              <KV k="Ability" v="Q" />
              <KV k="Pause" v="Esc" />
            </InfoCard>
            <InfoCard title="Touch" accent="#ff9ed1">
              <KV k="Lanes" v="Swipe left / right" />
              <KV k="Jump" v="Swipe up" />
              <KV k="Slide" v="Swipe down" />
              <KV k="Ability" v="Tap the bottom-left button" />
            </InfoCard>
            <InfoCard title="Gyro (mobile)" accent="#7ce0a8">
              <KV k="Lanes" v="Tilt your device" />
              <KV k="Jump / Slide" v="Swipe" />
              <KV k="Setup" v="Enable in title-screen settings" />
            </InfoCard>
          </Grid>
        </Section>

        {/* ── Characters ── */}
        <Section
          id="characters"
          title="Characters"
          kicker={`Roster · ${CHARACTERS.length}`}
        >
          <P>
            Each character has a passive ability that scales with how many
            characters you own — collect the full roster to amplify every
            individual ability.
          </P>
          <Grid>
            {CHARACTERS.map((c) => (
              <InfoCard
                key={c.id}
                title={c.name}
                subtitle={c.tagline}
                accent={c.bodyColor}
              >
                <P small>{c.description}</P>
                <KV k="Passive" v={c.ability.name} />
                <KV
                  k="Effect"
                  v={c.ability.describe(c.ability.scale(CHARACTERS.length))}
                />
                <KV k="Signature" v={`${c.signature.icon} ${c.signature.name}`} />
                <KV
                  k="Unlock"
                  v={
                    c.coinPrice > 0
                      ? `${c.coinPrice.toLocaleString()} coins`
                      : c.unlockScore > 0
                      ? `Score ${c.unlockScore.toLocaleString()}`
                      : "Available from start"
                  }
                />
              </InfoCard>
            ))}
          </Grid>
        </Section>

        {/* ── Gear ── */}
        <Section id="gear" title="Gear" kicker={`Catalog · ${GEARS.length}`}>
          <P>
            Permanent equipment crafted from mined ore. Equip one piece at a
            time — bonuses stay active for every run.
          </P>
          <Grid>
            {GEARS.map((g) => (
              <InfoCard key={g.id} title={`${g.icon} ${g.name}`} accent="#ffd166">
                <P small>{g.blurb}</P>
                <KV k="Cost" v={formatCost(g.cost)} />
              </InfoCard>
            ))}
          </Grid>
        </Section>

        {/* ── Boosts ── */}
        <Section id="boosts" title="Boosts" kicker={`Catalog · ${BOOSTS.length}`}>
          <P>
            Single-use consumables crafted from ore. Stockpile them between
            runs and use the ones that match your current strategy.
          </P>
          <Grid>
            {BOOSTS.map((b) => (
              <InfoCard key={b.id} title={`${b.icon} ${b.name}`} accent="#ff9900">
                <P small>{b.blurb}</P>
                <KV k="Cost" v={formatCost(b.cost)} />
              </InfoCard>
            ))}
          </Grid>
        </Section>

        {/* ── Biomes ── */}
        <Section id="biomes" title="Biomes" kicker={`Variety · ${BIOMES.length}`}>
          <P>
            The track cycles through different environments as you run. Each
            biome has its own lighting, fog, and palette.
          </P>
          <Grid>
            {BIOMES.map((b) => (
              <InfoCard key={b.id} title={b.name} accent={b.skyHorizon}>
                <div
                  style={{
                    display: "flex",
                    gap: 6,
                    marginBottom: 8,
                  }}
                >
                  <Swatch color={b.skyTop} label="Sky" />
                  <Swatch color={b.skyHorizon} label="Horizon" />
                  <Swatch color={b.trackBase} label="Track" />
                  <Swatch color={b.groundColor} label="Ground" />
                </div>
                <KV k="Fog" v={`${b.fogNear}–${b.fogFar} m`} />
              </InfoCard>
            ))}
          </Grid>
        </Section>

        {/* ── Daily Streak ── */}
        <Section id="daily" title="Daily Streak" kicker="7-Day Cycle">
          <P>
            Claim a reward every calendar day. Skip a day and the streak
            resets to 1. After day 7 the cycle wraps around so long-term
            players keep earning.
          </P>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${DAILY_REWARDS.length}, 1fr)`,
              gap: 8,
            }}
          >
            {DAILY_REWARDS.map((r) => (
              <div
                key={r.day}
                style={{
                  background: "rgba(40,30,20,0.55)",
                  border: `2px solid ${r.color}55`,
                  borderRadius: 10,
                  padding: "10px 4px",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    fontSize: 9,
                    letterSpacing: 2,
                    color: "#aaa",
                    textTransform: "uppercase",
                  }}
                >
                  Day {r.day}
                </div>
                <div style={{ fontSize: 22 }}>{r.icon}</div>
                <div
                  style={{
                    fontSize: 9,
                    color: r.color,
                    marginTop: 4,
                    minHeight: 22,
                    lineHeight: 1.2,
                  }}
                >
                  {r.label.replace(/^\+/, "")}
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* ── Missions ── */}
        <Section
          id="missions"
          title="Daily Missions"
          kicker={`Pool · ${MISSION_POOL.length}`}
        >
          <P>
            Three missions roll daily from this pool. Complete and claim them
            for bonus rewards on top of the streak.
          </P>
          <Grid>
            {MISSION_POOL.map((m) => (
              <InfoCard key={m.id} title={`${m.icon} ${m.label}`} accent="#7ce0a8">
                <KV k="Reward" v={formatMissionReward(m.reward)} />
              </InfoCard>
            ))}
          </Grid>
        </Section>

        {/* ── Packs ── */}
        <Section id="packs" title="Pack Store" kicker="Local Stub">
          <P>
            All purchases are simulated locally — no real charge is made. Each
            pack permanently boosts mythical-beast spawn rates and grants its
            listed bonuses.
          </P>
          <Grid>
            {PACK_DEFS.map((p) => (
              <InfoCard
                key={p.id}
                title={p.label}
                subtitle={`$${p.priceUsd.toFixed(2)}`}
                accent={p.color}
              >
                <P small>{p.blurb}</P>
                {p.spawnBoost > 0 && (
                  <KV k="Spawn boost" v={`+${Math.round(p.spawnBoost * 100)}%`} />
                )}
                {p.bonusCoins > 0 && (
                  <KV k="Coins" v={`+${p.bonusCoins.toLocaleString()}`} />
                )}
                {p.bonusGems !== undefined && p.bonusGems > 0 && (
                  <KV k="Gems" v={`+${p.bonusGems}`} />
                )}
                {p.unlocksCharacterId && (
                  <KV k="Unlocks" v={p.unlocksCharacterId} />
                )}
                {p.isLimitedEdition && (
                  <KV k="Tag" v="★ Limited Edition" />
                )}
                {p.unlocksEverything && (
                  <KV k="Tag" v="◆ Whale Tier · unlocks everything" />
                )}
              </InfoCard>
            ))}
          </Grid>
        </Section>

        <div
          style={{
            marginTop: 40,
            textAlign: "center",
            fontSize: 11,
            color: "#666",
            letterSpacing: 2,
          }}
        >
          End of compendium.
        </div>
      </div>
    </div>
  );
}

// ── tiny presentational helpers ──────────────────────────────────

function Section({
  id,
  title,
  kicker,
  children,
}: {
  id: string;
  title: string;
  kicker: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} style={{ marginBottom: 36, scrollMarginTop: 24 }}>
      <div
        style={{
          fontSize: 10,
          letterSpacing: 4,
          color: "#c4955a",
          textTransform: "uppercase",
          marginBottom: 4,
        }}
      >
        {kicker}
      </div>
      <h2
        style={{
          fontSize: 24,
          fontWeight: 900,
          color: "#ffd700",
          margin: "0 0 14px",
          letterSpacing: 1.5,
          borderBottom: "1px solid rgba(212,169,106,0.3)",
          paddingBottom: 8,
        }}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
        gap: 12,
      }}
    >
      {children}
    </div>
  );
}

function InfoCard({
  title,
  subtitle,
  accent,
  children,
}: {
  title: string;
  subtitle?: string;
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        background: "rgba(20,14,8,0.7)",
        border: `1px solid ${accent}55`,
        borderLeft: `3px solid ${accent}`,
        borderRadius: 10,
        padding: "12px 14px",
      }}
    >
      <div
        style={{
          fontSize: 14,
          fontWeight: 800,
          color: "#fff",
          marginBottom: subtitle ? 1 : 6,
        }}
      >
        {title}
      </div>
      {subtitle && (
        <div
          style={{
            fontSize: 10,
            letterSpacing: 2,
            color: accent,
            textTransform: "uppercase",
            marginBottom: 8,
          }}
        >
          {subtitle}
        </div>
      )}
      {children}
    </div>
  );
}

function P({
  children,
  small,
}: {
  children: React.ReactNode;
  small?: boolean;
}) {
  return (
    <p
      style={{
        fontSize: small ? 12 : 13,
        lineHeight: 1.55,
        color: small ? "#bcc" : "#cfeff7",
        margin: small ? "0 0 8px" : "0 0 12px",
      }}
    >
      {children}
    </p>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 8,
        fontSize: 11,
        padding: "3px 0",
        borderBottom: "1px dashed rgba(255,255,255,0.06)",
      }}
    >
      <span style={{ color: "#9ec0c8", letterSpacing: 1 }}>{k}</span>
      <span style={{ color: "#fff", fontWeight: 600, textAlign: "right" }}>
        {v}
      </span>
    </div>
  );
}

function Swatch({ color, label }: { color: string; label: string }) {
  return (
    <div style={{ flex: 1, textAlign: "center" }}>
      <div
        style={{
          height: 20,
          background: color,
          borderRadius: 4,
          border: "1px solid rgba(255,255,255,0.1)",
          marginBottom: 2,
        }}
      />
      <div style={{ fontSize: 8, color: "#888", letterSpacing: 1 }}>
        {label}
      </div>
    </div>
  );
}

function formatCost(cost: {
  silver?: number;
  gold?: number;
  diamond?: number;
}): string {
  const parts: string[] = [];
  if (cost.silver) parts.push(`🥈 ${cost.silver}`);
  if (cost.gold) parts.push(`🥇 ${cost.gold}`);
  if (cost.diamond) parts.push(`💠 ${cost.diamond}`);
  return parts.length ? parts.join(" · ") : "Free";
}

function formatMissionReward(r: {
  kind: string;
  amount: number;
  oreType?: string;
  boostId?: string;
}): string {
  switch (r.kind) {
    case "coins":
      return `🪙 +${r.amount} coins`;
    case "gems":
      return `💎 +${r.amount} gems`;
    case "ore":
      return `⛏️ +${r.amount} ${r.oreType ?? "ore"}`;
    case "boost":
      return `🧲 +${r.amount} ${r.boostId ?? "boost"}`;
    default:
      return `+${r.amount}`;
  }
}
