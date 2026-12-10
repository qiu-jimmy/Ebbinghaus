function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

Component({
  properties: {
    visible: {
      type: Boolean,
      value: false
    },
    mode: {
      type: String,
      value: 'selector' // 'selector' | 'date'
    },
    title: {
      type: String,
      value: '请选择'
    },
    range: {
      type: Array,
      value: []
    },
    value: {
      type: Number,
      value: 0
    },
    dateValue: {
      type: String,
      value: ''
    },
    startDate: {
      type: String,
      value: ''
    }
  },

  data: {
    tempIndex: 0,
    years: [],
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    days: [],
    dateIndexes: [0, 0, 0]
  },

  observers: {
    'visible, mode, value, dateValue, range': function(visible, mode, value, dateValue) {
      if (!visible) return;
      if (mode === 'selector') {
        const maxIdx = Math.max(0, (this.data.range || []).length - 1);
        const safeIdx = Math.max(0, Math.min(maxIdx, Number(value) || 0));
        this.setData({ tempIndex: safeIdx });
      } else if (mode === 'date') {
        this.initDateColumns(dateValue);
      }
    }
  },

  methods: {
    noop() {},

    initDateColumns(dateStr) {
      const now = new Date();
      let y = now.getFullYear();
      let m = now.getMonth() + 1;
      let d = now.getDate();

      if (dateStr && /^\d{4}-\d{1,2}-\d{1,2}$/.test(dateStr)) {
        const parts = dateStr.split('-').map(Number);
        y = parts[0];
        m = parts[1];
        d = parts[2];
      }

      const startYear = now.getFullYear();
      const years = [];
      for (let i = 0; i <= 5; i++) {
        years.push(startYear + i);
      }
      if (years.indexOf(y) === -1) {
        years.unshift(y);
      }

      const daysCount = getDaysInMonth(y, m);
      const days = [];
      for (let i = 1; i <= daysCount; i++) {
        days.push(i);
      }

      const yIdx = Math.max(0, years.indexOf(y));
      const mIdx = Math.max(0, Math.min(11, m - 1));
      const dIdx = Math.max(0, Math.min(daysCount - 1, d - 1));

      this.setData({
        years,
        days,
        dateIndexes: [yIdx, mIdx, dIdx]
      });
    },

    onSelectorChange(e) {
      const val = e.detail.value && e.detail.value[0] !== undefined ? e.detail.value[0] : 0;
      this.setData({ tempIndex: val });
    },

    onDateChange(e) {
      const val = e.detail.value || [0, 0, 0];
      const yIdx = val[0] || 0;
      const mIdx = val[1] || 0;
      let dIdx = val[2] || 0;

      const year = this.data.years[yIdx] || new Date().getFullYear();
      const month = this.data.months[mIdx] || 1;
      const daysCount = getDaysInMonth(year, month);
      const days = [];
      for (let i = 1; i <= daysCount; i++) {
        days.push(i);
      }
      if (dIdx >= daysCount) {
        dIdx = daysCount - 1;
      }

      this.setData({
        days,
        dateIndexes: [yIdx, mIdx, dIdx]
      });
    },

    onCancel() {
      this.triggerEvent('cancel');
    },

    onConfirm() {
      if (this.data.mode === 'selector') {
        this.triggerEvent('confirm', { value: this.data.tempIndex });
      } else {
        const [yIdx, mIdx, dIdx] = this.data.dateIndexes;
        const year = this.data.years[yIdx];
        const month = this.data.months[mIdx];
        const day = this.data.days[dIdx];
        let dateStr = `${year}-${pad2(month)}-${pad2(day)}`;
        if (this.data.startDate && dateStr < this.data.startDate) {
          dateStr = this.data.startDate;
        }
        this.triggerEvent('confirm', { value: dateStr });
      }
    }
  }
});
