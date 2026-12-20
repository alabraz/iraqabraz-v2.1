import React from 'react';
import type { FormFieldSchemaItem, Language } from '../../types/platform';

interface DynamicFieldsRendererProps {
  lang: Language;
  fields?: FormFieldSchemaItem[];
  values: Record<string, string | string[] | boolean>;
  onChange: (key: string, value: string | string[] | boolean) => void;
}

export const DynamicFieldsRenderer: React.FC<DynamicFieldsRendererProps> = ({
  lang,
  fields = [],
  values,
  onChange,
}) => {
  const ar = lang === 'ar';
  const visible = [...fields]
    .filter((f) => f.isVisible)
    .sort((a, b) => a.order - b.order);

  if (visible.length === 0) return null;

  return (
    <div className="space-y-4">
      {visible.map((field) => {
        const label = ar ? field.labelAr : field.labelEn;
        const placeholder = ar ? field.placeholderAr || '' : field.placeholderEn || '';
        const val = values[field.key];

        if (field.fieldType === 'checkbox') {
          return (
            <label
              key={field.id}
              className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={Boolean(val)}
                required={field.required}
                onChange={(e) => onChange(field.key, e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
              />
              <span>
                {label}
                {field.required ? ' *' : ''}
              </span>
            </label>
          );
        }

        if (field.fieldType === 'multi_select' && field.options && field.options.length > 0) {
          const selected = Array.isArray(val) ? val : [];
          return (
            <div key={field.id} className="space-y-2">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {label}
                {field.required ? ' *' : ''}
              </div>
              <div className="flex flex-wrap gap-2">
                {field.options.map((opt) => {
                  const checked = selected.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        const next = checked
                          ? selected.filter((item) => item !== opt.value)
                          : [...selected, opt.value];
                        onChange(field.key, next);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                        checked
                          ? 'bg-cyan-600 text-white border-cyan-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-cyan-500/40'
                      }`}
                    >
                      {ar ? opt.labelAr : opt.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }

        if (field.fieldType === 'select' && field.options && field.options.length > 0) {
          return (
            <div key={field.id}>
              <label className="block text-xs font-medium mb-1 text-slate-700 dark:text-slate-200">
                {label}
                {field.required ? ' *' : ''}
              </label>
              <select
                required={field.required}
                value={typeof val === 'string' ? val : ''}
                onChange={(e) => onChange(field.key, e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                <option value="">{placeholder || (ar ? 'اختر...' : 'Select...')}</option>
                {field.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {ar ? opt.labelAr : opt.labelEn}
                  </option>
                ))}
              </select>
            </div>
          );
        }

        if (field.fieldType === 'textarea') {
          return (
            <div key={field.id}>
              <label className="block text-xs font-medium mb-1 text-slate-700 dark:text-slate-200">
                {label}
                {field.required ? ' *' : ''}
              </label>
              <textarea
                rows={3}
                required={field.required}
                value={typeof val === 'string' ? val : ''}
                placeholder={placeholder}
                onChange={(e) => onChange(field.key, e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white"
              />
            </div>
          );
        }

        const htmlType =
          field.fieldType === 'phone'
            ? 'tel'
            : field.fieldType === 'number' || field.fieldType === 'email' || field.fieldType === 'url' || field.fieldType === 'date'
            ? field.fieldType
            : 'text';

        return (
          <div key={field.id}>
            <label className="block text-xs font-medium mb-1 text-slate-700 dark:text-slate-200">
              {label}
              {field.required ? ' *' : ''}
            </label>
            <input
              type={htmlType}
              required={field.required}
              value={typeof val === 'string' ? val : ''}
              placeholder={placeholder}
              onChange={(e) => onChange(field.key, e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white"
            />
          </div>
        );
      })}
    </div>
  );
};
