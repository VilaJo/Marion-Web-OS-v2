/** Ouvre une nouvelle facture depuis n'importe quel écran. */
import { useCallback } from 'react';
import { useUIStore } from '../stores';
import { requestNextInvoiceNumber } from '../services/invoiceNumbering';

export function useNewInvoice() {
    const setCurrentInvoiceToEdit = useUIStore((s) => s.setCurrentInvoiceToEdit);
    const setShowGlobalInvoiceModal = useUIStore((s) => s.setShowGlobalInvoiceModal);

    return useCallback(async () => {
        const number = await requestNextInvoiceNumber();
        const now = new Date().toISOString();
        setCurrentInvoiceToEdit({
            invoice: {
                id: `inv-${Date.now()}`,
                number,
                date: now.split('T')[0],
                amount: 0,
                status: 'Draft',
                type: 'Invoice',
                items: [],
                clientAddress: '',
                paymentTermsDays: 30,
                history: [{ at: now, actor: 'Marion', action: 'create' }],
            },
        });
        setShowGlobalInvoiceModal(true);
    }, [setCurrentInvoiceToEdit, setShowGlobalInvoiceModal]);
}
