import { describe, expect, it } from 'vitest';
import { formatRelativeDate } from '../../utils/projectHealth';

const day = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

describe('formatRelativeDate', () => {
    it("ne décale pas les échéances d'un jour", () => {
        expect(formatRelativeDate(day(0))).toBe("aujourd'hui");
        expect(formatRelativeDate(day(1))).toBe('demain');
        expect(formatRelativeDate(day(-1))).toBe('hier');
    });
});
