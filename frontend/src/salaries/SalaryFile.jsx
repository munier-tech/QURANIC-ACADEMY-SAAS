import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';

const SALARY_TOAST_IDS = {
  save: 'salary-save',
  bulk: 'salary-bulk-save',
  markPaid: 'salary-mark-paid',
  remove: 'salary-delete',
};
import {
  Box, Typography, Button, TextField, Select, MenuItem, InputLabel, FormControl,
  Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Dialog, DialogTitle, DialogContent, DialogActions, Grid, Tabs, Tab, Card,
  CardContent, Chip, CircularProgress, IconButton, Tooltip, Avatar, Stack,
  useMediaQuery, useTheme, Divider,
} from '@mui/material';
import {
  Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon, Paid as PaidIcon,
  AttachMoney as AttachMoneyIcon, People as PeopleIcon, BarChart as BarChartIcon,
  CalendarMonth as CalendarMonthIcon, FilterAlt as FilterIcon,
  CheckCircle as CheckCircleIcon, Cancel as CancelIcon,
  TrendingUp as TrendingUpIcon, School as SchoolIcon, ReceiptLong as ReceiptLongIcon,
} from '@mui/icons-material';
import { useSalaryStore } from '../store/salaryStore';
import { extractApiError, translateError } from '../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const translations = {
  so: {
    title: 'Maamulka Mushaharka',
    subtitle: 'Maamul wax ku ool ah oo mushaharka macalimiinta',
    addSalary: 'Ku Dar Diiwaan Mushahar',
    addAllSalaries: 'Ku Dar Dhammaan Mushaharka',
    teacher: 'Macalin',
    amount: 'Qadarka',
    month: 'Bisha',
    year: 'Sanadka',
    bonus: 'AbaalMarin',
    deductions: 'Lacag ka Goosasho',
    note: 'Qoraal',
    paid: 'La Bixiyay',
    unpaid: 'Aan La Bixin',
    markAsPaid: 'Calaamadee in La Bixiyay',
    edit: 'Wax Ka Beddel',
    delete: 'Tirtir',
    cancel: 'Jooji',
    save: 'Kaydi',
    totalSalaries: 'Wadarta Mushaharka',
    paidSalaries: 'Mushaharka La Bixiyay',
    unpaidSalaries: 'Mushaharka Aan La Bixin',
    totalAmount: 'Wadarta Qadarka',
    paidAmount: 'Qadar La Bixiyay',
    unpaidAmount: 'Qadar Aan La Bixin',
    salaryRecords: 'Diiwaanka Mushaharka',
    statistics: 'Tirakoob',
    allTeachers: 'Macalimiinta Oo Dhan',
    createSuccess: 'Diiwaanka mushahara si guul leh ayaa loo abuuray',
    updateSuccess: 'Diiwaanka mushahara si guul leh ayaa loo cusboonaysiiyay',
    deleteSuccess: 'Diiwaanka mushahara si guul leh ayaa loo tirtiray',
    markPaidSuccess: 'Mushaharka si guul leh ayaa loo calaamadeeyay in la bixiyay',
    selectTeacher: 'Xulo Macalin',
    selectMonth: 'Xulo Bisha',
    selectYear: 'Xulo Sanadka',
    confirmDelete: 'Ma hubtaa inaad rabto inaad tirtirto diiwaankan mushahara?',
    requiredField: 'Goobtan waa lagama maarmaanka ah',
    loading: 'Soo dejinta...',
    noRecords: 'Lama helin diiwaan mushahar',
    noTeachers: 'Macalimiin lama helin',
    filter: 'Filter',
    clear: 'Nadiif',
    total: 'Wadarta',
    status: 'Xaalad',
    actions: 'Tallaabooyin',
    salaryStatus: 'Xaaladda Mushaharka',
    currentPeriod: 'Mudada Hadda',
    noRecord: 'Diiwaan ma jiro',
    quickStats: 'Tirakoob Degdeg ah',
    paymentProgress: 'Horumarinta Bixinta',
  },
};

const months = [
  { value: 1, label: { so: 'Janaayo' }, short: 'Jan' },
  { value: 2, label: { so: 'Febraayo' }, short: 'Feb' },
  { value: 3, label: { so: 'Maarso' }, short: 'Mar' },
  { value: 4, label: { so: 'Abriil' }, short: 'Apr' },
  { value: 5, label: { so: 'Maajo' }, short: 'May' },
  { value: 6, label: { so: 'Juun' }, short: 'Jun' },
  { value: 7, label: { so: 'Luuliyo' }, short: 'Jul' },
  { value: 8, label: { so: 'Agoosto' }, short: 'Aug' },
  { value: 9, label: { so: 'Sebtembar' }, short: 'Sep' },
  { value: 10, label: { so: 'Oktoobar' }, short: 'Oct' },
  { value: 11, label: { so: 'Nofembar' }, short: 'Nov' },
  { value: 12, label: { so: 'Desembar' }, short: 'Dec' },
];

const currentYear = new Date().getFullYear();
const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

const EMERALD = {
  50:  '#ecfdf5',
  100: '#d1fae5',
  200: '#a7f3d0',
  300: '#6ee7b7',
  500: '#10b981',
  600: '#059669',
  700: '#047857',
  800: '#065f46',
  900: '#064e3b',
  950: '#022c22',
};

const E = (key) => EMERALD[key] || EMERALD[700];

export default function SalaryFile() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const isSmallMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const language = 'so';
  const t = translations[language];

  const {
    salaryRecords, teachers, salaryStatistics, loading,
    createSalaryRecord, createAllTeachersSalaries, getAllTeachers,
    getAllSalaryRecords, updateSalaryRecord, deleteSalaryRecord, getSalaryStatistics,
  } = useSalaryStore();

  const [tabValue, setTabValue] = useState(0);
  const [openDialog, setOpenDialog] = useState(false);
  const [openBulkDialog, setOpenBulkDialog] = useState(false);
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [currentRecord, setCurrentRecord] = useState(null);
  const [filters, setFilters] = useState({ month: new Date().getMonth() + 1, year: currentYear, paid: '' });

  const [formData, setFormData] = useState({
    teacher: '', amount: '', month: filters.month, year: filters.year,
    bonus: '', deductions: '', note: '', paid: false,
  });

  const [bulkFormData, setBulkFormData] = useState({
    amount: '', month: filters.month, year: filters.year, bonus: '', deductions: '', note: '',
  });

  useEffect(() => {
    getAllSalaryRecords(filters);
    getSalaryStatistics(filters.month, filters.year);
    getAllTeachers(filters.month, filters.year);
  }, [filters.month, filters.year, filters.paid]);

  const handleTabChange = (_e, newValue) => setTabValue(newValue);

  const handleOpenDialog = (record = null) => {
    setCurrentRecord(record);
    if (record) {
      setFormData({
        teacher: record.teacher?._id || '',
        amount: record.amount ?? '',
        month: record.month, year: record.year,
        bonus: record.bonus ?? '',
        deductions: record.deductions ?? '',
        note: record.note ?? '',
        paid: !!record.paid,
      });
    } else {
      setFormData({
        teacher: '', amount: '', month: filters.month, year: filters.year,
        bonus: '', deductions: '', note: '', paid: false,
      });
    }
    setOpenDialog(true);
  };

  const handleOpenBulkDialog = () => {
    setBulkFormData({ amount: '', month: filters.month, year: filters.year, bonus: '', deductions: '', note: '' });
    setOpenBulkDialog(true);
  };

  const handleCloseDialog = () => { setOpenDialog(false); setOpenBulkDialog(false); };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };
  const handleBulkInputChange = (e) => {
    const { name, value } = e.target;
    setBulkFormData((prev) => ({ ...prev, [name]: value }));
  };

  const clearFilters = () => setFilters({ month: new Date().getMonth() + 1, year: currentYear, paid: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (currentRecord) {
        toast.loading('Cusboonaysiinaya mushaharka...', { toastId: SALARY_TOAST_IDS.save });
        await updateSalaryRecord(currentRecord._id, { ...formData, paid: !!formData.paid });
        toast.success(t.updateSuccess, { toastId: SALARY_TOAST_IDS.save });
      } else {
        toast.loading('Diiwaangelinaya mushaharka...', { toastId: SALARY_TOAST_IDS.save });
        await createSalaryRecord({ ...formData, paid: !!formData.paid });
        toast.success(t.createSuccess, { toastId: SALARY_TOAST_IDS.save });
      }
      setOpenDialog(false);
      getAllSalaryRecords(filters);
      getSalaryStatistics(filters.month, filters.year);
      getAllTeachers(filters.month, filters.year);
    } catch (error) {
      console.error('Error saving salary record:', error);
      toast.error(apiErr(error, 'Khalad ayaa dhacay markii la kaydinayay mushaharka'), { toastId: SALARY_TOAST_IDS.save });
    }
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    try {
      toast.loading('Diiwaangelinaya mushaharrada macallimiinta...', { toastId: SALARY_TOAST_IDS.bulk });
      await createAllTeachersSalaries(bulkFormData);
      toast.success(t.createSuccess, { toastId: SALARY_TOAST_IDS.bulk });
      setOpenBulkDialog(false);
      getAllSalaryRecords(filters);
      getSalaryStatistics(filters.month, filters.year);
      getAllTeachers(filters.month, filters.year);
    } catch (error) {
      console.error('Error creating bulk salaries:', error);
      toast.error(apiErr(error, 'Khalad ayaa dhacay markii la abuurayay mushaharrada'), { toastId: SALARY_TOAST_IDS.bulk });
    }
  };

  const handleMarkAsPaid = async (record) => {
    try {
      toast.loading('Cusboonaysiinaya xaaladda lacag bixinta...', { toastId: SALARY_TOAST_IDS.markPaid });
      await updateSalaryRecord(record._id, { paid: true });
      toast.success(t.markPaidSuccess, { toastId: SALARY_TOAST_IDS.markPaid });
      getAllSalaryRecords(filters);
      getSalaryStatistics(filters.month, filters.year);
    } catch (error) {
      console.error('Error marking salary as paid:', error);
      toast.error(apiErr(error, 'Khalad ayaa dhacay'), { toastId: SALARY_TOAST_IDS.markPaid });
    }
  };

  const handleOpenDeleteDialog = (record) => { setCurrentRecord(record); setOpenDeleteDialog(true); };

  const handleDelete = async () => {
    if (!currentRecord) return;
    try {
      toast.loading('Tirtiraya mushaharka...', { toastId: SALARY_TOAST_IDS.remove });
      await deleteSalaryRecord(currentRecord._id);
      toast.success(t.deleteSuccess, { toastId: SALARY_TOAST_IDS.remove });
      setOpenDeleteDialog(false);
      getAllSalaryRecords(filters);
      getSalaryStatistics(filters.month, filters.year);
      getAllTeachers(filters.month, filters.year);
    } catch (error) {
      console.error('Error deleting salary record:', error);
      toast.error(apiErr(error, 'Khalad ayaa dhacay markii la tirtirayay mushaharka'), { toastId: SALARY_TOAST_IDS.remove });
    }
  };

  const getMonthName = (monthValue) => {
    const m = months.find((mm) => mm.value === monthValue);
    return m ? m.label[language] : '';
  };

  const calculateProgress = () => {
    const total = salaryStatistics?.totalSalaries || 0;
    const paid = salaryStatistics?.paidSalaries || 0;
    return total > 0 ? (paid / total) * 100 : 0;
  };

  const renderSalaryRecordCells = (record) => {
    const totalStr = (record.totalAmount ?? (Number(record.amount || 0) + Number(record.bonus || 0) - Number(record.deductions || 0))).toLocaleString();

    if (isMobile) {
      return (
        <>
          <TableCell>
            <Stack direction="row" alignItems="center" spacing={1.5}>
              <Avatar sx={{ width: 40, height: 40, bgcolor: E(100), color: E(800), fontWeight: 700 }}>
                {record.teacher?.name?.charAt(0) || '?'}
              </Avatar>
              <Box flex={1}>
                <Typography variant="subtitle2" fontWeight="bold" sx={{ color: E(950) }}>
                  {record.teacher?.name || 'N/A'}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 0.5 }} alignItems="center">
                  <Chip
                    label={record.paid ? t.paid : t.unpaid}
                    size="small"
                    icon={record.paid ? <CheckCircleIcon /> : <CancelIcon />}
                    sx={{
                      height: 22, fontSize: '0.7rem', fontWeight: 700,
                      bgcolor: record.paid ? E(100) : '#fee2e2',
                      color: record.paid ? E(900) : '#991b1b',
                      '& .MuiChip-icon': { color: record.paid ? E(700) : '#b91c1c' },
                    }}
                  />
                  <Typography variant="body2" fontWeight="bold" sx={{ color: E(800) }}>
                    ${totalStr}
                  </Typography>
                </Stack>
              </Box>
            </Stack>
          </TableCell>
          <TableCell align="right">
            <Stack direction="row" spacing={0.5} justifyContent="flex-end">
              <Tooltip title={t.edit}>
                <IconButton size="small" onClick={() => handleOpenDialog(record)} sx={{ color: E(700), '&:hover': { bgcolor: E(100) } }}>
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title={t.delete}>
                <IconButton size="small" onClick={() => handleOpenDeleteDialog(record)} sx={{ color: '#b91c1c', '&:hover': { bgcolor: '#fee2e2' } }}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              {!record.paid && (
                <Tooltip title={t.markAsPaid}>
                  <IconButton size="small" onClick={() => handleMarkAsPaid(record)} sx={{ color: E(700), '&:hover': { bgcolor: E(100) } }}>
                    <PaidIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Stack>
          </TableCell>
        </>
      );
    }

    return (
      <>
        <TableCell>
          <Stack direction="row" alignItems="center" spacing={2}>
            <Avatar sx={{ width: 40, height: 40, bgcolor: E(100), color: E(800), fontWeight: 700 }}>
              {record.teacher?.name?.charAt(0) || '?'}
            </Avatar>
            <Typography fontWeight={600} sx={{ color: E(950) }}>{record.teacher?.name || 'N/A'}</Typography>
          </Stack>
        </TableCell>
        <TableCell>
          <Typography fontWeight="bold" sx={{ color: E(900) }}>${Number(record.amount || 0).toLocaleString()}</Typography>
        </TableCell>
        <TableCell>
          <Typography sx={{ color: E(700), fontWeight: 600 }}>+${Number(record.bonus || 0).toLocaleString()}</Typography>
        </TableCell>
        <TableCell>
          <Typography sx={{ color: '#b91c1c', fontWeight: 600 }}>-${Number(record.deductions || 0).toLocaleString()}</Typography>
        </TableCell>
        <TableCell>
          <Typography fontWeight="bold" fontSize="1.05rem" sx={{ color: E(950) }}>${totalStr}</Typography>
        </TableCell>
        <TableCell>
          <Chip
            label={record.paid ? t.paid : t.unpaid}
            size="small"
            icon={record.paid ? <CheckCircleIcon /> : <CancelIcon />}
            sx={{
              fontWeight: 700,
              bgcolor: record.paid ? E(100) : '#fee2e2',
              color: record.paid ? E(900) : '#991b1b',
              '& .MuiChip-icon': { color: record.paid ? E(700) : '#b91c1c' },
            }}
          />
        </TableCell>
        <TableCell>
          <Stack direction="row" spacing={1}>
            <Tooltip title={t.edit}>
              <IconButton size="small" onClick={() => handleOpenDialog(record)} sx={{ color: E(700), '&:hover': { bgcolor: E(100) } }}>
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title={t.delete}>
              <IconButton size="small" onClick={() => handleOpenDeleteDialog(record)} sx={{ color: '#b91c1c', '&:hover': { bgcolor: '#fee2e2' } }}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            {!record.paid && (
              <Tooltip title={t.markAsPaid}>
                <IconButton size="small" onClick={() => handleMarkAsPaid(record)} sx={{ color: E(700), '&:hover': { bgcolor: E(100) } }}>
                  <PaidIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        </TableCell>
      </>
    );
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#fafdfb' }}>
      <Box sx={{ p: isSmallMobile ? 2 : 4, maxWidth: 1400, mx: 'auto' }}>

        {/* Header */}
        <Stack
          direction={isMobile ? 'column' : 'row'}
          justifyContent="space-between"
          alignItems={isMobile ? 'flex-start' : 'center'}
          spacing={2}
          sx={{ mb: 4 }}
        >
          <Stack direction="row" alignItems="center" spacing={2}>
            <Box sx={{
              width: 48, height: 48, borderRadius: 3,
              background: `linear-gradient(135deg, ${E(600)}, ${E(800)})`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: `0 10px 25px ${E(600)}55`,
            }}>
              <AttachMoneyIcon sx={{ color: 'white' }} />
            </Box>
            <Box>
              <Typography variant={isMobile ? 'h5' : 'h4'} sx={{ fontWeight: 800, color: E(950), letterSpacing: -0.5 }}>
                {t.title}
              </Typography>
              <Typography variant="body2" sx={{ color: E(800), fontWeight: 500 }}>
                {t.subtitle}
              </Typography>
            </Box>
          </Stack>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpenDialog()}
            sx={{
              borderRadius: 3, px: 3, py: 1.2, textTransform: 'none', fontWeight: 700,
              bgcolor: E(700), color: 'white',
              boxShadow: `0 8px 20px ${E(700)}44`,
              '&:hover': { bgcolor: E(800), boxShadow: `0 10px 24px ${E(800)}55` },
            }}
          >
            {t.addSalary}
          </Button>
        </Stack>

        {/* Period card (dark emerald) */}
        <Card elevation={0} sx={{
          borderRadius: 4, p: isSmallMobile ? 2.5 : 3.5, mb: 4,
          background: `linear-gradient(135deg, ${E(700)}, ${E(900)})`,
          color: 'white', position: 'relative', overflow: 'hidden',
          boxShadow: `0 14px 40px ${E(900)}33`,
        }}>
          <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
            <Box sx={{
              width: 44, height: 44, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.18)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              backdropFilter: 'blur(6px)',
            }}>
              <CalendarMonthIcon />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ opacity: 0.85, textTransform: 'uppercase', letterSpacing: 1.5, fontWeight: 700 }}>
                {t.currentPeriod}
              </Typography>
              <Typography variant={isMobile ? 'h6' : 'h5'} sx={{ fontWeight: 800 }}>
                {getMonthName(filters.month)} {filters.year}
              </Typography>
            </Box>
          </Stack>

          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth size="small">
                <InputLabel sx={{ color: 'rgba(255,255,255,0.85)' }}>{t.month}</InputLabel>
                <Select
                  value={filters.month}
                  onChange={(e) => setFilters({ ...filters, month: e.target.value })}
                  label={t.month}
                  sx={{
                    bgcolor: 'rgba(255,255,255,0.15)', color: 'white',
                    '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.35)' },
                    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.6)' },
                    '& .MuiSvgIcon-root': { color: 'white' },
                    '& .MuiSelect-select': { fontWeight: 600 },
                  }}
                >
                  {months.map((m) => <MenuItem key={m.value} value={m.value}>{isMobile ? m.short : m.label[language]}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth size="small">
                <InputLabel sx={{ color: 'rgba(255,255,255,0.85)' }}>{t.year}</InputLabel>
                <Select
                  value={filters.year}
                  onChange={(e) => setFilters({ ...filters, year: e.target.value })}
                  label={t.year}
                  sx={{
                    bgcolor: 'rgba(255,255,255,0.15)', color: 'white',
                    '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.35)' },
                    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.6)' },
                    '& .MuiSvgIcon-root': { color: 'white' },
                    '& .MuiSelect-select': { fontWeight: 600 },
                  }}
                >
                  {years.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => handleOpenDialog()}
                fullWidth
                sx={{
                  height: 40, borderRadius: 2, textTransform: 'none', fontWeight: 700,
                  bgcolor: 'white', color: E(800),
                  '&:hover': { bgcolor: E(50) },
                }}
              >
                {t.addSalary}
              </Button>
            </Grid>
          </Grid>
        </Card>

        {/* Statistics cards */}
        <Grid container spacing={2} sx={{ mb: 4 }}>
          {[
            { icon: <PeopleIcon />, label: t.totalSalaries, value: salaryStatistics?.totalSalaries || 0, accent: E(700), bg: E(50) },
            { icon: <PaidIcon />, label: t.paidSalaries, value: salaryStatistics?.paidSalaries || 0, accent: E(600), bg: E(100) },
            { icon: <AttachMoneyIcon />, label: t.unpaidSalaries, value: salaryStatistics?.unpaidSalaries || 0, accent: '#b91c1c', bg: '#fee2e2' },
          ].map((stat, i) => (
            <Grid item xs={12} sm={6} md={4} key={i}>
              <Card elevation={0} sx={{
                borderRadius: 4, p: isSmallMobile ? 2 : 3,
                border: `1px solid ${E(200)}`,
                bgcolor: 'white',
                boxShadow: '0 4px 20px rgba(6,95,70,0.06)',
              }}>
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Box sx={{
                    width: isSmallMobile ? 48 : 56, height: isSmallMobile ? 48 : 56,
                    borderRadius: 3, bgcolor: stat.bg, color: stat.accent,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {stat.icon}
                  </Box>
                  <Box flex={1}>
                    <Typography sx={{
                      textTransform: 'uppercase', letterSpacing: 1.2,
                      fontWeight: 700, color: E(800), fontSize: '0.7rem',
                    }}>
                      {stat.label}
                    </Typography>
                    <Typography sx={{
                      fontWeight: 800, color: stat.accent,
                      fontSize: isSmallMobile ? '1.6rem' : '1.9rem', lineHeight: 1.15,
                    }}>
                      {stat.value}
                    </Typography>
                  </Box>
                </Stack>
              </Card>
            </Grid>
          ))}
        </Grid>

        {/* Main content */}
        <Card elevation={0} sx={{
          borderRadius: 4, overflow: 'hidden',
          border: `1px solid ${E(200)}`,
          boxShadow: '0 8px 30px rgba(6,95,70,0.08)',
        }}>
          <Box sx={{ bgcolor: E(50), borderBottom: `1px solid ${E(200)}` }}>
            <Tabs
              value={tabValue}
              onChange={handleTabChange}
              variant={isMobile ? 'scrollable' : 'fullWidth'}
              scrollButtons={isMobile ? 'auto' : false}
              sx={{
                minHeight: 56,
                '& .MuiTab-root': {
                  textTransform: 'none', fontWeight: 700, color: E(800),
                  minHeight: 56, py: 0,
                  '&.Mui-selected': { color: E(950) },
                },
                '& .MuiTabs-indicator': { height: 3, bgcolor: E(700) },
              }}
            >
              <Tab icon={<ReceiptLongIcon />} iconPosition="start" label={t.salaryRecords} />
              <Tab icon={<BarChartIcon />} iconPosition="start" label={t.statistics} />
              <Tab icon={<SchoolIcon />} iconPosition="start" label={t.allTeachers} />
            </Tabs>
          </Box>

          <Box sx={{ p: isSmallMobile ? 2 : 3 }}>
            {/* Tab 0: Salary records */}
            {tabValue === 0 && (
              <Box>
                <Box sx={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-between', alignItems: isMobile ? 'flex-start' : 'center', mb: 3, gap: 2 }}>
                  <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap">
                    <Typography variant="h6" sx={{ fontWeight: 800, color: E(950) }}>{t.salaryRecords}</Typography>
                    <Chip
                      label={`${getMonthName(filters.month)} ${filters.year}`}
                      size="small"
                      sx={{ bgcolor: E(100), color: E(900), fontWeight: 700 }}
                    />
                  </Stack>

                  <Stack direction={isMobile ? 'column' : 'row'} spacing={1.5} width={isMobile ? '100%' : 'auto'}>
                    <Button
                      variant="outlined"
                      startIcon={<FilterIcon />}
                      onClick={handleOpenBulkDialog}
                      fullWidth={isMobile}
                      sx={{
                        borderRadius: 2, textTransform: 'none', fontWeight: 700,
                        borderColor: E(300), color: E(800),
                        '&:hover': { borderColor: E(600), bgcolor: E(50) },
                      }}
                    >
                      {t.addAllSalaries}
                    </Button>

                    <FormControl size="small" sx={{ minWidth: isMobile ? '100%' : 140 }}>
                      <InputLabel sx={{ color: E(800), fontWeight: 600 }}>{t.status}</InputLabel>
                      <Select
                        value={filters.paid}
                        onChange={(e) => setFilters({ ...filters, paid: e.target.value })}
                        label={t.status}
                        sx={{
                          fontWeight: 600,
                          '& .MuiOutlinedInput-notchedOutline': { borderColor: E(300) },
                          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: E(600) },
                        }}
                      >
                        <MenuItem value="">All</MenuItem>
                        <MenuItem value="true">{t.paid}</MenuItem>
                        <MenuItem value="false">{t.unpaid}</MenuItem>
                      </Select>
                    </FormControl>

                    <Button onClick={clearFilters} sx={{ textTransform: 'none', color: E(800), fontWeight: 700 }}>
                      {t.clear}
                    </Button>
                  </Stack>
                </Box>

                <TableContainer component={Paper} elevation={0} sx={{ borderRadius: 3, border: `1px solid ${E(200)}` }}>
                  <Table sx={{ minWidth: isMobile ? 320 : 750 }}>
                    <TableHead sx={{ bgcolor: E(50) }}>
                      <TableRow>
                        {isMobile ? (
                          <>
                            <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.teacher}</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.actions}</TableCell>
                          </>
                        ) : (
                          <>
                            <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.teacher}</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.amount}</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.bonus}</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.deductions}</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.total}</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.status}</TableCell>
                            <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.actions}</TableCell>
                          </>
                        )}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {loading ? (
                        <TableRow>
                          <TableCell colSpan={isMobile ? 2 : 7} align="center" sx={{ py: 8 }}>
                            <CircularProgress size={28} sx={{ color: E(700) }} />
                          </TableCell>
                        </TableRow>
                      ) : salaryRecords.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={isMobile ? 2 : 7} align="center" sx={{ py: 8 }}>
                            <Typography sx={{ color: E(800), fontWeight: 500 }}>{t.noRecords}</Typography>
                          </TableCell>
                        </TableRow>
                      ) : salaryRecords.map((record) => (
                        <TableRow key={record._id} hover sx={{ '&:hover': { bgcolor: E(50) } }}>
                          {renderSalaryRecordCells(record)}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            )}

            {/* Tab 1: Statistics */}
            {tabValue === 1 && (
              <Box>
                <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 3 }} flexWrap="wrap">
                  <Typography variant="h6" sx={{ fontWeight: 800, color: E(950) }}>{t.statistics}</Typography>
                  <Chip
                    label={`${getMonthName(filters.month)} ${filters.year}`}
                    size="small"
                    sx={{ bgcolor: E(100), color: E(900), fontWeight: 700 }}
                  />
                </Stack>

                <Grid container spacing={2}>
                  {[
                    { icon: <AttachMoneyIcon />, label: t.totalAmount, value: salaryStatistics?.totalAmount || 0, accent: E(700), bg: E(50) },
                    { icon: <CheckCircleIcon />, label: t.paidAmount, value: salaryStatistics?.paidAmount || 0, accent: E(600), bg: E(100) },
                    { icon: <CancelIcon />, label: t.unpaidAmount, value: salaryStatistics?.unpaidAmount || 0, accent: '#b91c1c', bg: '#fee2e2' },
                  ].map((stat, i) => (
                    <Grid item xs={12} md={4} key={i}>
                      <Card elevation={0} sx={{
                        p: isSmallMobile ? 2 : 3, borderRadius: 3,
                        border: `1px solid ${E(200)}`, bgcolor: 'white',
                      }}>
                        <Stack direction="row" alignItems="center" spacing={2} mb={2}>
                          <Box sx={{
                            width: 40, height: 40, borderRadius: 2, bgcolor: stat.bg, color: stat.accent,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                          }}>
                            {stat.icon}
                          </Box>
                          <Typography sx={{ fontWeight: 700, color: E(800), textTransform: 'uppercase', fontSize: '0.72rem', letterSpacing: 1 }}>
                            {stat.label}
                          </Typography>
                        </Stack>
                        <Typography sx={{ fontWeight: 800, color: stat.accent, fontSize: '1.9rem' }}>
                          ${Number(stat.value).toLocaleString()}
                        </Typography>
                      </Card>
                    </Grid>
                  ))}
                </Grid>

                <Card elevation={0} sx={{
                  mt: 3, p: 3, borderRadius: 3,
                  border: `1px solid ${E(200)}`,
                  bgcolor: E(50),
                }}>
                  <Stack direction="row" alignItems="center" spacing={2} mb={2}>
                    <TrendingUpIcon sx={{ color: E(700) }} />
                    <Typography sx={{ fontWeight: 800, color: E(950) }}>{t.paymentProgress}</Typography>
                  </Stack>
                  <Box sx={{ position: 'relative', height: 10, bgcolor: E(100), borderRadius: 5, overflow: 'hidden' }}>
                    <Box sx={{
                      position: 'absolute', left: 0, top: 0, bottom: 0,
                      width: `${calculateProgress()}%`,
                      background: `linear-gradient(90deg, ${E(600)}, ${E(700)})`,
                      borderRadius: 5, transition: 'width 0.3s ease',
                    }} />
                  </Box>
                  <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mt: 1.5 }}>
                    <Typography sx={{ fontWeight: 800, color: E(950), fontSize: '1.6rem' }}>{calculateProgress().toFixed(1)}%</Typography>
                    <Typography variant="caption" sx={{ color: E(800), fontWeight: 500 }}>
                      {salaryStatistics?.paidSalaries || 0} of {salaryStatistics?.totalSalaries || 0} teachers paid
                    </Typography>
                  </Stack>
                </Card>
              </Box>
            )}

            {/* Tab 2: All teachers */}
            {tabValue === 2 && (
              <TableContainer component={Paper} elevation={0} sx={{ borderRadius: 3, border: `1px solid ${E(200)}` }}>
                <Table>
                  <TableHead sx={{ bgcolor: E(50) }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.teacher}</TableCell>
                      {!isMobile && (
                        <>
                          <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Email</TableCell>
                          <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Subject</TableCell>
                        </>
                      )}
                      <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.salaryStatus}</TableCell>
                      <TableCell sx={{ fontWeight: 800, color: E(950), fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.actions}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={isMobile ? 3 : 5} align="center" sx={{ py: 8 }}>
                          <CircularProgress size={28} sx={{ color: E(700) }} />
                        </TableCell>
                      </TableRow>
                    ) : teachers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={isMobile ? 3 : 5} align="center" sx={{ py: 8 }}>
                          <Typography sx={{ color: E(800), fontWeight: 500 }}>{t.noTeachers}</Typography>
                        </TableCell>
                      </TableRow>
                    ) : teachers.map((teacher) => (
                      <TableRow key={teacher._id} hover sx={{ '&:hover': { bgcolor: E(50) } }}>
                        <TableCell>
                          <Stack direction="row" alignItems="center" spacing={2}>
                            <Avatar sx={{ bgcolor: E(100), color: E(800), fontWeight: 700 }}>
                              {teacher.name?.charAt(0) || '?'}
                            </Avatar>
                            <Box>
                              <Typography fontWeight={600} sx={{ color: E(950) }}>{teacher.name}</Typography>
                              {isMobile && (
                                <Typography variant="caption" sx={{ color: E(800) }}>{teacher.email}</Typography>
                              )}
                            </Box>
                          </Stack>
                        </TableCell>
                        {!isMobile && (
                          <>
                            <TableCell sx={{ color: E(900) }}>{teacher.email}</TableCell>
                            <TableCell sx={{ color: E(900) }}>{teacher.subject}</TableCell>
                          </>
                        )}
                        <TableCell>
                          {teacher.salaryRecord ? (
                            <Chip
                              label={teacher.salaryRecord.paid ? t.paid : t.unpaid}
                              size="small"
                              icon={teacher.salaryRecord.paid ? <CheckCircleIcon /> : <CancelIcon />}
                              sx={{
                                fontWeight: 700,
                                bgcolor: teacher.salaryRecord.paid ? E(100) : '#fee2e2',
                                color: teacher.salaryRecord.paid ? E(900) : '#991b1b',
                                '& .MuiChip-icon': { color: teacher.salaryRecord.paid ? E(700) : '#b91c1c' },
                              }}
                            />
                          ) : (
                            <Chip
                              label={t.noRecord}
                              size="small"
                              variant="outlined"
                              sx={{ fontWeight: 700, borderColor: E(300), color: E(800) }}
                            />
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            size="small"
                            variant="contained"
                            onClick={() => {
                              if (teacher.salaryRecord) {
                                handleOpenDialog(teacher.salaryRecord);
                              } else {
                                setCurrentRecord(null);
                                setFormData({
                                  teacher: teacher._id, amount: '', month: filters.month, year: filters.year,
                                  bonus: '', deductions: '', note: '', paid: false,
                                });
                                setOpenDialog(true);
                              }
                            }}
                            sx={{
                              borderRadius: 2, textTransform: 'none', fontWeight: 700,
                              bgcolor: teacher.salaryRecord ? E(100) : E(700),
                              color: teacher.salaryRecord ? E(900) : 'white',
                              boxShadow: teacher.salaryRecord ? 'none' : `0 4px 12px ${E(700)}44`,
                              '&:hover': {
                                bgcolor: teacher.salaryRecord ? E(200) : E(800),
                              },
                            }}
                          >
                            {teacher.salaryRecord ? t.edit : t.addSalary}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        </Card>

        {/* ============ ADD/EDIT DIALOG ============ */}
        <Dialog open={openDialog} onClose={handleCloseDialog} fullWidth maxWidth="sm" fullScreen={isSmallMobile}>
          <DialogTitle sx={{
            background: `linear-gradient(135deg, ${E(700)}, ${E(900)})`,
            color: 'white', fontWeight: 800, fontSize: '1.15rem',
          }}>
            {currentRecord ? t.edit : t.addSalary}
          </DialogTitle>
          <DialogContent sx={{ pt: 3 }}>
            <form onSubmit={handleSubmit}>
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel sx={{ color: E(800) }}>{t.teacher}</InputLabel>
                    <Select
                      name="teacher" value={formData.teacher} onChange={handleInputChange}
                      label={t.teacher} required disabled={!!currentRecord}
                      sx={{ '& .MuiOutlinedInput-notchedOutline': { borderColor: E(300) } }}
                    >
                      <MenuItem value="">{t.selectTeacher}</MenuItem>
                      {teachers.map((teacher) => (
                        <MenuItem key={teacher._id} value={teacher._id}>{teacher.name}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    name="amount" label={t.amount} type="number"
                    value={formData.amount} onChange={handleInputChange} fullWidth required
                    sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: E(300) }, '&:hover fieldset': { borderColor: E(600) } }, '& label': { color: E(800) } }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth>
                    <InputLabel sx={{ color: E(800) }}>{t.month}</InputLabel>
                    <Select name="month" value={formData.month} onChange={handleInputChange} label={t.month} required
                      sx={{ '& .MuiOutlinedInput-notchedOutline': { borderColor: E(300) } }}>
                      {months.map((m) => <MenuItem key={m.value} value={m.value}>{m.label[language]}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth>
                    <InputLabel sx={{ color: E(800) }}>{t.year}</InputLabel>
                    <Select name="year" value={formData.year} onChange={handleInputChange} label={t.year} required
                      sx={{ '& .MuiOutlinedInput-notchedOutline': { borderColor: E(300) } }}>
                      {years.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    name="bonus" label={t.bonus} type="number"
                    value={formData.bonus} onChange={handleInputChange} fullWidth
                    sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: E(300) }, '&:hover fieldset': { borderColor: E(600) } }, '& label': { color: E(800) } }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    name="deductions" label={t.deductions} type="number"
                    value={formData.deductions} onChange={handleInputChange} fullWidth
                    sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: E(300) }, '&:hover fieldset': { borderColor: E(600) } }, '& label': { color: E(800) } }}
                  />
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    name="note" label={t.note} value={formData.note} onChange={handleInputChange}
                    fullWidth multiline rows={3}
                    sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: E(300) }, '&:hover fieldset': { borderColor: E(600) } }, '& label': { color: E(800) } }}
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel sx={{ color: E(800) }}>{t.status}</InputLabel>
                    <Select
                      name="paid" value={String(formData.paid)}
                      onChange={(e) => setFormData((prev) => ({ ...prev, paid: e.target.value === 'true' }))}
                      label={t.status}
                      sx={{ '& .MuiOutlinedInput-notchedOutline': { borderColor: E(300) } }}
                    >
                      <MenuItem value={'false'}>{t.unpaid}</MenuItem>
                      <MenuItem value={'true'}>{t.paid}</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
              <DialogActions sx={{ mt: 2, pt: 2 }}>
                <Button onClick={handleCloseDialog} sx={{ textTransform: 'none', fontWeight: 700, color: E(800) }}>
                  {t.cancel}
                </Button>
                <Button type="submit" variant="contained" sx={{
                  textTransform: 'none', fontWeight: 700, borderRadius: 2,
                  bgcolor: E(700), '&:hover': { bgcolor: E(800) },
                }}>
                  {t.save}
                </Button>
              </DialogActions>
            </form>
          </DialogContent>
        </Dialog>

        {/* ============ BULK DIALOG ============ */}
        <Dialog open={openBulkDialog} onClose={() => setOpenBulkDialog(false)} fullWidth maxWidth="sm" fullScreen={isSmallMobile}>
          <DialogTitle sx={{
            background: `linear-gradient(135deg, ${E(700)}, ${E(900)})`,
            color: 'white', fontWeight: 800, fontSize: '1.15rem',
          }}>
            {t.addAllSalaries}
          </DialogTitle>
          <DialogContent sx={{ pt: 3 }}>
            <form onSubmit={handleBulkSubmit}>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    name="amount" label={t.amount} type="number"
                    value={bulkFormData.amount} onChange={handleBulkInputChange} fullWidth required
                    sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: E(300) }, '&:hover fieldset': { borderColor: E(600) } }, '& label': { color: E(800) } }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    name="bonus" label={t.bonus} type="number"
                    value={bulkFormData.bonus} onChange={handleBulkInputChange} fullWidth
                    sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: E(300) }, '&:hover fieldset': { borderColor: E(600) } }, '& label': { color: E(800) } }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    name="deductions" label={t.deductions} type="number"
                    value={bulkFormData.deductions} onChange={handleBulkInputChange} fullWidth
                    sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: E(300) }, '&:hover fieldset': { borderColor: E(600) } }, '& label': { color: E(800) } }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth>
                    <InputLabel sx={{ color: E(800) }}>{t.month}</InputLabel>
                    <Select name="month" value={bulkFormData.month} onChange={handleBulkInputChange} label={t.month} required
                      sx={{ '& .MuiOutlinedInput-notchedOutline': { borderColor: E(300) } }}>
                      {months.map((m) => <MenuItem key={m.value} value={m.value}>{m.label[language]}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth>
                    <InputLabel sx={{ color: E(800) }}>{t.year}</InputLabel>
                    <Select name="year" value={bulkFormData.year} onChange={handleBulkInputChange} label={t.year} required
                      sx={{ '& .MuiOutlinedInput-notchedOutline': { borderColor: E(300) } }}>
                      {years.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
                    </Select>
                  </FormControl>
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    name="note" label={t.note} value={bulkFormData.note} onChange={handleBulkInputChange}
                    fullWidth multiline rows={3}
                    sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: E(300) }, '&:hover fieldset': { borderColor: E(600) } }, '& label': { color: E(800) } }}
                  />
                </Grid>
              </Grid>
              <DialogActions sx={{ mt: 2, pt: 2 }}>
                <Button onClick={() => setOpenBulkDialog(false)} sx={{ textTransform: 'none', fontWeight: 700, color: E(800) }}>
                  {t.cancel}
                </Button>
                <Button type="submit" variant="contained" sx={{
                  textTransform: 'none', fontWeight: 700, borderRadius: 2,
                  bgcolor: E(700), '&:hover': { bgcolor: E(800) },
                }}>
                  {t.save}
                </Button>
              </DialogActions>
            </form>
          </DialogContent>
        </Dialog>

        {/* ============ DELETE DIALOG ============ */}
        <Dialog open={openDeleteDialog} onClose={() => setOpenDeleteDialog(false)} maxWidth="xs" fullWidth>
          <DialogTitle sx={{ fontWeight: 800, color: '#991b1b' }}>
            {t.confirmDelete}
          </DialogTitle>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={() => setOpenDeleteDialog(false)} sx={{ textTransform: 'none', fontWeight: 700, color: E(800) }}>
              {t.cancel}
            </Button>
            <Button
              onClick={handleDelete}
              variant="contained"
              sx={{
                textTransform: 'none', fontWeight: 700, borderRadius: 2,
                bgcolor: '#b91c1c', '&:hover': { bgcolor: '#991b1b' },
              }}
            >
              {t.delete}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </Box>
  );
}
