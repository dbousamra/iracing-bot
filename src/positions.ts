// iRacing's /results/get positions are 0-based: the winner has
// finish_position 0 (confirmed on subsession 90434572, where the winner has
// finish_position 0 and finish_position_in_class 0). Everything the bot shows
// or compares is 1-based, so every read of a results/get position goes through
// these helpers. /stats/member_recent_races is already 1-based and does not.

type Positioned = {
	finish_position?: number | null;
	finish_position_in_class?: number | null;
	starting_position?: number | null;
};

/** 1-based finish within the car's class (overall when no class position). 0 when unknown. */
export const classFinish = (res: Positioned): number => {
	const raw = res.finish_position_in_class ?? res.finish_position;
	return raw === null || raw === undefined || raw < 0 ? 0 : raw + 1;
};

/** 1-based overall finish. 0 when unknown. */
export const overallFinish = (res: Positioned): number => {
	const raw = res.finish_position;
	return raw === null || raw === undefined || raw < 0 ? 0 : raw + 1;
};

/** 1-based starting position. 0 when unknown. */
export const startPosition = (res: Positioned): number => {
	const raw = res.starting_position;
	return raw === null || raw === undefined || raw < 0 ? 0 : raw + 1;
};
