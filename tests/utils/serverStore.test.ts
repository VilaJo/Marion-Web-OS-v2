import { describe, expect, it } from 'vitest';
import { reconcile } from '../../utils/serverStore';

const fresh = { dirty: false, synced: false };
describe('reconcile', () => {
    it('envoie au Mac ce qui n’existait que dans le navigateur', () => {
        expect(reconcile([{ id: 'a' }], null, fresh)).toEqual({ value: [{ id: 'a' }], push: true });
        expect(reconcile(null, null, fresh)).toEqual({ value: null, push: false });
    });
    it('remplit un navigateur vide', () => expect(reconcile(null, [{ id: 'a' }], fresh)).toEqual({ value: [{ id: 'a' }], push: false }));
    it('additionne à la première rencontre, sans doublon', () => {
        const out = reconcile([{ id: 'a', t: 'vieux' }, { id: 'b' }], [{ id: 'a', t: 'neuf' }], fresh);
        expect(out).toEqual({ value: [{ id: 'a', t: 'neuf' }, { id: 'b' }], push: true });
        expect(reconcile({ items: [{ id: 'b' }], date: '1' }, { items: [{ id: 'a' }], date: '2' }, fresh).value).toEqual({ items: [{ id: 'a' }, { id: 'b' }], date: '2' });
    });
    it('ensuite, le Mac fait foi sauf changement non enregistré', () => {
        expect(reconcile([], [{ id: 'a' }], { dirty: false, synced: true })).toEqual({ value: [{ id: 'a' }], push: false });
        expect(reconcile([], [{ id: 'a' }], { dirty: true, synced: true })).toEqual({ value: [], push: true });
    });
});
