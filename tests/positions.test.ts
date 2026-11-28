import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// iracing.ts imports util.ts, which loads config (and needs Discord/iRacing
// secrets). Swap in the two helpers it actually uses.
vi.mock("../src/util", () => ({
	compact: <T>(xs: (T | null | undefined)[]) =>
		xs.filter((x): x is T => x !== null && x !== undefined),
	map: async <T, R>(xs: T[], fn: (x: T) => Promise<R>) =>
		Promise.all(xs.map(fn)),
}));

import { buildTeamRaceEmbed } from "../src/embeds";
import { getTeamRaceData } from "../src/iracing";
import type { IRacingClient } from "../src/iracing-client";
import { classFinish, overallFinish, startPosition } from "../src/positions";

describe("1-based positions from results/get", () => {
	it("turns iRacing's 0-based winner into P1", () => {
		expect(
			classFinish({ finish_position: 0, finish_position_in_class: 0 }),
		).toBe(1);
		expect(overallFinish({ finish_position: 0 })).toBe(1);
		expect(startPosition({ starting_position: 0 })).toBe(1);
	});

	it("prefers the class position in multi-class races", () => {
		expect(
			classFinish({ finish_position: 20, finish_position_in_class: 2 }),
		).toBe(3);
	});

	it("returns 0 when there is no position", () => {
		expect(classFinish({})).toBe(0);
		expect(overallFinish({ finish_position: -1 })).toBe(0);
	});
});

// Real result: 2026 Creventic 992 Endurance Cup at Spa, split 1 (other teams
// anonymised). iRacing's site shows EDR Endurotech Racing #5 in 13th; the bot
// posted P12 because it showed the raw 0-based position, and the car name as
// the team name.
describe("team race at Spa (subsession 90434572)", () => {
	const fixture = JSON.parse(
		readFileSync("tests/fixtures/spa-90434572-team-race.json", "utf-8"),
	);
	const client = {
		getResults: async () => fixture,
	} as unknown as IRacingClient;
	const team = () =>
		getTeamRaceData(client, {
			subsessionId: 90434572,
			teamId: -484751,
			trackedCustomerIds: fixture.session_results[0].results
				.flatMap(
					(r: { driver_results: { cust_id: number }[] }) => r.driver_results,
				)
				.map((dr: { cust_id: number }) => dr.cust_id),
		});

	it("reads EDR's finish as 13th, as on iRacing's site", async () => {
		const t = await team();
		expect(t.teamPosition).toBe(13);
		expect(t.teamPositionInClass).toBe(13);
		expect(t.classEntries).toBe(51);
	});

	it("uses the team's name, not the car's", async () => {
		expect((await team()).teamName).toBe(
			"EDR Endurotech Racing #5 - Live on TTV",
		);
	});

	it("gives the Bottle-Meter 1-based positions for the whole field", async () => {
		const positions = (await team()).classResults
			.map((r) => r.finishPosition)
			.sort((a, b) => a - b);
		expect(positions[0]).toBe(1);
		expect(positions.at(-1)).toBe(51);
	});

	it("posts P13 / 51 with the team name and no repeated car", async () => {
		const embed = buildTeamRaceEmbed(await team(), () => null).toJSON();
		const lines = (embed.description ?? "").split("\n");
		expect(lines[0]).toBe(
			"### 👥 EDR Endurotech Racing #5 - Live on TTV · P13 / 51",
		);
		expect(lines[1]).toBe(
			"🏁 **Creventic 992 Endurance Cup** · Circuit de Spa-Francorchamps",
		);
		expect(lines[2]).toBe("SOF **3773** · Overall **P13 / 51**");
		expect(embed.fields?.find((f) => f.name === "Finish (class)")?.value).toBe(
			"**P13**",
		);
	});
});
