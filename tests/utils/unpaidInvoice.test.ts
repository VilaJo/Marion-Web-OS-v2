import { describe, it, expect } from 'vitest';
import { isUnpaidInvoice } from '../../utils/invoiceEngine';
import { getPendingAmount, getProjectHealth } from '../../utils/projectHealth';

const inv = (status: string, over: Record<string, unknown> = {}) =>
    ({ id: status, number: status, type: 'Invoice', status, amount: 100, date: '2020-01-01', items: [], ...over }) as any;
const project = (invoices: unknown[]) => ({ invoices, tasks: [] }) as any;

describe('unpaid invoices', () => {
    it('counts an issued ("Sent") invoice as unpaid', () => {
        expect(isUnpaidInvoice(inv('Sent'))).toBe(true);
        expect(getPendingAmount(project([inv('Sent')]))).toBe(100);
    });

    it('ignores paid, voided and archived invoices, and estimates', () => {
        const none = [inv('Paid'), inv('Voided'), inv('Archived'), inv('Sent', { type: 'Estimate' })];
        expect(none.some(isUnpaidInvoice)).toBe(false);
        expect(getPendingAmount(project(none))).toBe(0);
    });

    it('subtracts partial payments', () => {
        expect(getPendingAmount(project([inv('Partial', { payments: [{ amount: 30 }] })]))).toBe(70);
    });

    it('flags a client whose issued invoice is overdue, but not for a draft or voided one', () => {
        const dueDate = '2020-02-01';
        expect(getProjectHealth(project([inv('Sent', { dueDate })]))).toBe('danger');
        expect(getProjectHealth(project([inv('Draft', { dueDate }), inv('Voided', { dueDate })]))).toBe('good');
    });
});
