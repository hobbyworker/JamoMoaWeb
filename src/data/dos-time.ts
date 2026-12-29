/** A moment as a zip records it: an MS-DOS date and time, in local time, to two seconds — 1980 to 2107. */
export interface DosDateTime {
    readonly date: number;
    readonly time: number;
}

/** `moment` as a zip records it; a moment outside the years a zip can hold becomes the nearest one it can. */
export function dosDateTime(moment: Date): DosDateTime {
    const year = moment.getFullYear();
    if (year < 1980) return { date: (1 << 5) | 1, time: 0 };
    if (year > 2107) return { date: (127 << 9) | (12 << 5) | 31, time: (23 << 11) | (59 << 5) | 29 };
    return {
        date: ((year - 1980) << 9) | ((moment.getMonth() + 1) << 5) | moment.getDate(),
        time: (moment.getHours() << 11) | (moment.getMinutes() << 5) | (moment.getSeconds() >> 1),
    };
}
