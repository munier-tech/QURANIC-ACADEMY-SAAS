import { create } from 'zustand';
import axios from '../config/axios';
import toast from 'react-hot-toast';

const TOAST_IDS = {
  create: 'store-finance-create',
  generate: 'store-finance-generate',
};

const useFinanceStore = create((set, get) => ({
  // State
  finances: [],
  currentFinance: null,
  financeSummary: null,
  yearlyBreakdown: null,
  loading: false,
  error: null,
  successMessage: null,

  // Add Finance
  addFinance: async (financeData) => {
    try {
      set({ loading: true, error: null, successMessage: null });
      
      toast.loading('Diiwaangelinaya maalgelinta...', { id: TOAST_IDS.create });
      const response = await axios.post('/finance/create', financeData);
      toast.dismiss(TOAST_IDS.create);
      
      set({  
        loading: false, 
        successMessage: response.data.message,
        finances: [response.data.finance, ...get().finances]
      });
      
      toast.success(response.data.message);
      return { success: true, finance: response.data.finance };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Khalad ayaa dhacay markii la abuurayay maalgelinta';
      toast.dismiss(TOAST_IDS.create);
      set({ loading: false, error: errorMessage });
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  },

  // Auto-generate monthly finance summary
  generateMonthlyFinance: async (month, year) => {
    try {
      set({ loading: true, error: null, successMessage: null });
      
      toast.loading('Abuuraya maalgelinta bisha...', { id: TOAST_IDS.generate });
      const response = await axios.post('/finance/generate-monthly', { month, year });
      toast.dismiss(TOAST_IDS.generate);
      
      set({  
        loading: false, 
        successMessage: response.data.message,
        finances: [response.data.finance, ...get().finances]
      });
      
      toast.success(response.data.message);
      return { success: true, finance: response.data.finance };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Khalad ayaa dhacay markii la abuurayay maalgelinta bishan';
      toast.dismiss(TOAST_IDS.generate);
      set({ loading: false, error: errorMessage });
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  },

  // Get All Finance
  getAllFinance: async () => {
    try {
      set({ loading: true, error: null });
      
      const response = await axios.get('/finance/getAll');
      
      set({ 
        loading: false, 
        finances: response.data.finance,
        successMessage: response.data.message
      });
      
      return { success: true, finances: response.data.finance };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Khalad ayaa dhacay markii la soo gelinayay maalgelinta';
      set({ loading: false, error: errorMessage });
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  },

  // Get Finance by ID
  getFinanceById: async (financeId) => {
    try {
      set({ loading: true, error: null });
      
      const response = await axios.get(`/finance/get/${financeId}`);
      
      set({ 
        loading: false, 
        currentFinance: response.data.finance,
        successMessage: response.data.message
      });
      
      return { success: true, finance: response.data.finance };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Khalad ayaa dhacay markii la soo gelinayay maalgelinta';
      set({ loading: false, error: errorMessage });
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  },

  // Get Finance Summary
  getFinanceSummary: async (month, year) => {
    try {
      set({ loading: true, error: null });
      
      const response = await axios.get(`/finance/summary?month=${month}&year=${year}`);
      
      set({ 
        loading: false, 
        financeSummary: response.data.summary,
        successMessage: response.data.message
      });
      
      return { success: true, summary: response.data.summary };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Khalad ayaa dhacay markii la soo gelinayay faahfaahinta maalgelinta';
      set({ loading: false, error: errorMessage });
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  },

  // Get Yearly Finance Breakdown
  getYearlyFinanceBreakdown: async (year) => {
    try {
      set({ loading: true, error: null });
      
      const response = await axios.get(`/finance/yearly-breakdown?year=${year}`);
      
      set({ 
        loading: false, 
        yearlyBreakdown: response.data.yearlyBreakdown,
        successMessage: response.data.message
      });
      
      return { success: true, yearlyBreakdown: response.data.yearlyBreakdown };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Khalad ayaa dhacay markii la soo gelinayay faahfaahinta maalgelinta sanadka';
      set({ loading: false, error: errorMessage });
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  },

  // Clear messages
  clearMessages: () => set({ error: null, successMessage: null }),

  // Calculate totals
  getTotalIncome: () => {
    const finances = get().finances;
    return finances.reduce((total, finance) => total + (finance.income || 0), 0);
  },

  getTotalExpenses: () => {
    const finances = get().finances;
    return finances.reduce((total, finance) => total + (finance.expenses || 0), 0);
  },

  getTotalDebt: () => {
    const finances = get().finances;
    return finances.reduce((total, finance) => total + (finance.debt || 0), 0);
  },

  getNetProfit: () => {
    const totalIncome = get().getTotalIncome();
    const totalExpenses = get().getTotalExpenses();
    return totalIncome - totalExpenses;
  },

  // Get auto-generated finances only
  getAutoGeneratedFinances: () => {
    const finances = get().finances;
    return finances.filter(finance => finance.isAutoGenerated);
  },

  // Get manual finances only
  getManualFinances: () => {
    const finances = get().finances;
    return finances.filter(finance => !finance.isAutoGenerated);
  }
}));

export default useFinanceStore;