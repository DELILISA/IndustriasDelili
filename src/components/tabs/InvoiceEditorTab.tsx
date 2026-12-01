import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { flushSync } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { Factura, FacturaItem } from '../../types';
import { getPanamaToday } from '../../utils/dateUtils';
import {
  Printer,
  Save,
  ArrowLeft,
  Plus,
  Trash2,
  Building,
  Calendar,
  Phone,
  Mail,
  MapPin,
  CheckCircle,
  CheckCircle2,
  X,
  ArrowRight,
  AlertCircle,
  Lock,
  ShieldCheck,
  Share2,
  Download,
  Loader2,
  FileText,
} from 'lucide-react';
import { generateInvoicePdfDocument, shareOrDownloadInvoicePdf, paginateInvoiceItems } from '../../utils/pdfGenerator';

export const InvoiceEditorTab: React.FC = () => {
  const {
    facturas,
    productos,
    clientes,
    activeInvoiceNumber,
    isReadOnlyInvoice,
    saveInvoice,
    setTab,
    openInvoiceEditor,
    addToast,
  } = useApp();

  // Invoice form state
  const [numero, setNumero] = useState<number>(2076);
  const [fecha, setFecha] = useState<string>(getPanamaToday());
  const [selectedClientName, setSelectedClientName] = useState<string>('');
  const [ruc, setRuc] = useState<string>('');
  const [telefono, setTelefono] = useState<string>('');
  const [correo, setCorreo] = useState<string>('');
  const [direccion, setDireccion] = useState<string>('');
  const [taxRate, setTaxRate] = useState<number>(0);
  const [items, setItems] = useState<FacturaItem[]>([{ producto: '', cant: 1, pu: 0 }]);
  const [notas, setNotas] = useState<string>('');
  const [isLocalReadOnly, setIsLocalReadOnly] = useState<boolean>(false);
  const [showValidationErrors, setShowValidationErrors] = useState<boolean>(false);

  // Computed effective RUC: resolves from invoice record or client catalog
  const effectiveRuc = useMemo(() => {
    if (ruc && ruc.trim()) return ruc.trim();
    if (!selectedClientName.trim()) return '';
    const match = clientes.find(
      (c) => c.nombre.trim().toLowerCase() === selectedClientName.trim().toLowerCase()
    );
    return match?.ruc?.trim() || '';
  }, [ruc, selectedClientName, clientes]);

  // Check whether current invoice is officially saved/generated in database
  const isInvoiceSaved = useMemo(() => {
    return facturas.some((f) => f.numero === numero);
  }, [facturas, numero]);

  // A generated/saved invoice is strictly inalterable and cannot be edited
  const isReadOnly = isInvoiceSaved || isLocalReadOnly;

  const setIsReadOnly = (val: boolean) => {
    if (isInvoiceSaved && !val) return; // Disallow unlocking already saved invoices
    setIsLocalReadOnly(val);
  };

  // Set of currently selected products (lowercase) for fast duplicate detection
  const selectedProductsSet = useMemo(() => {
    return new Set(
      items
        .map((i) => i.producto.trim().toLowerCase())
        .filter(Boolean)
    );
  }, [items]);

  // Track currently loaded invoice to prevent background polling from resetting user form
  const loadedTargetRef = useRef<number | 'new' | null>(null);

  const resetToNewInvoice = useCallback((explicitNextNumber?: number) => {
    setIsReadOnly(false);
    setShowValidationErrors(false);
    const maxNum = facturas.length > 0 ? Math.max(...facturas.map((f) => f.numero || 0)) : 2070;
    const nextNum = explicitNextNumber !== undefined ? explicitNextNumber : maxNum + 1;
    setNumero(nextNum);
    setFecha(getPanamaToday());
    setSelectedClientName('');
    setRuc('');
    setTelefono('');
    setCorreo('');
    setDireccion('');
    setTaxRate(0);
    setItems([{ producto: '', cant: 1, pu: 0 }]);
    setNotas('');
    loadedTargetRef.current = 'new';
  }, [facturas]);

  // Initialize invoice data depending on whether viewing existing or creating new
  useEffect(() => {
    if (activeInvoiceNumber !== null) {
      if (loadedTargetRef.current !== activeInvoiceNumber) {
        const existing = facturas.find((f) => f.numero === activeInvoiceNumber);
        if (existing) {
          setNumero(existing.numero);
          setFecha(existing.fecha);
          setSelectedClientName(existing.cliente);
          const matchedCli = clientes.find(
            (c) => c.nombre.trim().toLowerCase() === existing.cliente.trim().toLowerCase()
          );
          setRuc(existing.ruc || matchedCli?.ruc || '');
          setTelefono(existing.telefono || '');
          setCorreo(existing.correo || '');
          setDireccion(existing.direccion || '');
          setTaxRate(existing.taxRate !== undefined ? existing.taxRate : 0);
          setItems(existing.items.length > 0 ? JSON.parse(JSON.stringify(existing.items)) : [{ producto: '', cant: 1, pu: 0 }]);
          setNotas(existing.notas || '');
          setIsReadOnly(isReadOnlyInvoice);
          setShowValidationErrors(false);
          loadedTargetRef.current = activeInvoiceNumber;
        }
      }
    } else {
      if (loadedTargetRef.current !== 'new') {
        resetToNewInvoice();
      }
    }
  }, [activeInvoiceNumber, isReadOnlyInvoice, facturas, clientes, resetToNewInvoice]);

  // Handle client selection change
  const handleClientChange = (name: string) => {
    setSelectedClientName(name);
    if (name.trim()) {
      setShowValidationErrors(false);
    }
    const clientObj = clientes.find((c) => c.nombre === name);
    if (clientObj) {
      setRuc(clientObj.ruc || '');
      setTelefono(clientObj.telefono || '');
      setCorreo(clientObj.correo || '');
      setDireccion(clientObj.direccion || '');
    } else {
      setRuc('');
    }
  };

  // Format unit price to 2 decimals on blur
  const handlePriceBlur = (index: number) => {
    setItems((prev) => {
      const next = [...prev];
      if (next[index]) {
        next[index] = {
          ...next[index],
          pu: Number(Number(next[index].pu || 0).toFixed(2)),
        };
      }
      return next;
    });
  };

  // Line item handlers with duplicate prevention
  const handleProductChange = (index: number, productName: string) => {
    setIsReadOnly(false);

    if (!productName || !productName.trim()) {
      setItems((prev) => {
        const next = [...prev];
        if (next[index]) {
          next[index] = { producto: '', cant: 1, pu: 0 };
        }
        return next;
      });
      return;
    }

    const cleanTarget = productName.trim().toLowerCase();

    // Check if product is already added in another row
    const isDuplicate = items.some(
      (item, i) => i !== index && item.producto.trim().toLowerCase() === cleanTarget
    );

    if (isDuplicate) {
      addToast(`El producto "${productName}" ya está agregado en la factura. No se permite duplicar productos.`, 'error');
      return;
    }

    const prodObj = productos.find(
      (p) => p.producto.trim().toLowerCase() === cleanTarget
    );

    setItems((prev) => {
      const next = [...prev];
      if (!next[index]) {
        next[index] = { producto: '', cant: 1, pu: 0 };
      }

      if (prodObj) {
        const match = String(prodObj.minima || '').match(/\d+/);
        const minQty = match ? parseInt(match[0], 10) : 1;
        next[index] = {
          producto: prodObj.producto,
          cant: minQty > 0 ? minQty : 1,
          pu: Number(prodObj.precio) || 0,
        };
      } else {
        next[index] = {
          ...next[index],
          producto: productName,
        };
      }
      return next;
    });
  };

  const handleQuantityChange = (index: number, val: number) => {
    setIsReadOnly(false);
    setItems((prev) => {
      const next = [...prev];
      if (next[index]) {
        next[index] = { ...next[index], cant: Math.max(1, val || 1) };
      }
      return next;
    });
  };

  const handlePriceChange = (index: number, val: number) => {
    setIsReadOnly(false);
    setItems((prev) => {
      const next = [...prev];
      if (next[index]) {
        next[index] = { ...next[index], pu: Math.max(0, val || 0) };
      }
      return next;
    });
  };

  const handleAddItem = () => {
    setIsReadOnly(false);
    // If there is already an empty row, alert user
    const hasEmptyRow = items.some((i) => !i.producto.trim());
    if (hasEmptyRow) {
      addToast('Ya tiene una fila disponible para seleccionar producto.', 'info');
      return;
    }

    // If all products in catalog are already added
    if (productos.length > 0 && selectedProductsSet.size >= productos.length) {
      addToast('Ya se han agregado todos los productos registrados en el catálogo.', 'info');
      return;
    }

    setItems((prev) => [...prev, { producto: '', cant: 1, pu: 0 }]);
  };

  const handleRemoveItem = (index: number) => {
    setIsReadOnly(false);
    setItems((prev) => {
      if (prev.length <= 1) {
        return [{ producto: '', cant: 1, pu: 0 }];
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  // Calculations
  const subtotal = items.reduce((acc, item) => acc + item.cant * item.pu, 0);
  const taxAmount = subtotal * (taxRate / 100);
  const totalGeneral = subtotal + taxAmount;

  // Print prompt modal state
  const [printPrompt, setPrintPrompt] = useState<{
    isOpen: boolean;
    numero: number;
    nextNumero: number;
    cliente: string;
    total: number;
  }>({
    isOpen: false,
    numero: 0,
    nextNumero: 0,
    cliente: '',
    total: 0,
  });

  // Dedicated reliable browser print trigger with mobile & tablet synchronous execution
  const triggerBrowserPrint = useCallback(() => {
    // 1. Synchronously update DOM without delay so mobile browser gesture is preserved
    flushSync(() => {
      setPrintPrompt((prev) => ({ ...prev, isOpen: false }));
      setIsLocalReadOnly(true);
    });

    const isMobile =
      typeof window !== 'undefined' &&
      (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
        window.innerWidth < 768);

    // On mobile/tablet, open the complete vector multi-page PDF blob in a tab so iOS/Android native print includes all pages (1/3, 2/3, 3/3)
    if (isMobile) {
      try {
        const { blob, pageCount } = generateInvoicePdfDocument({
          numero,
          fecha,
          cliente: selectedClientName,
          ruc: effectiveRuc,
          telefono,
          correo,
          direccion,
          taxRate,
          total: totalGeneral,
          items,
          notas,
        });
        const blobUrl = URL.createObjectURL(blob);
        const win = window.open(blobUrl, '_blank');
        if (win) {
          addToast(`Documento PDF completo (${pageCount} pág.) abierto para imprimir o compartir.`, 'success');
          return;
        }
      } catch (e) {
        console.warn('Mobile PDF window open fallback to window.print():', e);
      }
    }

    // 2. Synchronous direct window.print() inside the user gesture
    window.focus();
    let printFired = false;

    try {
      if (typeof window.print === 'function') {
        window.print();
        printFired = true;
      }
    } catch (err) {
      console.warn('Direct window.print() failed:', err);
    }

    // 3. Fallback for iframe environments on mobile
    if (!printFired) {
      try {
        if (window.parent && window.parent !== window && typeof window.parent.print === 'function') {
          window.parent.print();
          printFired = true;
        }
      } catch (err) {
        console.warn('Parent window.print() failed:', err);
      }
    }
  }, [numero, fecha, selectedClientName, effectiveRuc, telefono, correo, direccion, taxRate, totalGeneral, items, notas, addToast]);

  // Save / Generate handler with strict mandatory fields validation
  const handleSave = () => {
    // Guard: Prevent modifying an already generated invoice
    if (isInvoiceSaved) {
      addToast(`La Factura N° ${numero} ya fue emitida oficialmente y no puede ser modificada.`, 'error');
      return;
    }

    // 1. Validate Client
    if (!selectedClientName || !selectedClientName.trim()) {
      setShowValidationErrors(true);
      addToast('Datos faltantes: Debe seleccionar un Cliente antes de guardar la factura.', 'error');
      return;
    }

    // 2. Validate Items existence
    if (items.length === 0) {
      setShowValidationErrors(true);
      addToast('Datos faltantes: Debe agregar al menos un producto a la factura.', 'error');
      return;
    }

    // 3. Validate every item line has a product selected
    const hasEmptyProduct = items.some((i) => !i.producto || !i.producto.trim());
    if (hasEmptyProduct) {
      setShowValidationErrors(true);
      addToast('Datos faltantes: Hay líneas sin producto seleccionado. Elija un producto o elimine la fila vacía.', 'error');
      return;
    }

    // 4. Validate quantity is valid (> 0)
    const hasInvalidQty = items.some((i) => !i.cant || i.cant <= 0);
    if (hasInvalidQty) {
      setShowValidationErrors(true);
      addToast('Datos faltantes: La cantidad de cada producto debe ser mayor a 0.', 'error');
      return;
    }

    // Validation passed
    setShowValidationErrors(false);

    const currentSavedNumber = numero;
    const nextConsecutiveNumber = currentSavedNumber + 1;

    const facturaToSave: Factura = {
      numero: currentSavedNumber,
      fecha,
      cliente: selectedClientName.trim(),
      ruc: effectiveRuc,
      telefono,
      correo,
      direccion,
      taxRate,
      total: totalGeneral,
      emitida: 'Sí',
      estado: 'Pendiente',
      items: items.map((i) => ({
        producto: i.producto.trim(),
        cant: Number(i.cant) || 1,
        pu: Number(Number(i.pu || 0).toFixed(2)),
      })),
      notas,
    };

    const success = saveInvoice(facturaToSave);
    if (success) {
      // Prompt user immediately if they wish to print the generated invoice
      setIsReadOnly(true);
      setPrintPrompt({
        isOpen: true,
        numero: currentSavedNumber,
        nextNumero: nextConsecutiveNumber,
        cliente: selectedClientName.trim(),
        total: totalGeneral,
      });
    }
  };

  // Print generated invoice and keep official view ready without premature reset
  const handleConfirmPrint = () => {
    const invoiceToPrintNum = printPrompt.numero;
    const nextNum = printPrompt.nextNumero || invoiceToPrintNum + 1;
    triggerBrowserPrint();
    addToast(
      `Factura N° ${invoiceToPrintNum} lista. Puede imprimir el comprobante o usar 'Facturar N° ${nextNum}' para continuar.`,
      'success'
    );
  };

  // Skip printing and immediately transition to the next blank consecutive invoice
  const handleSkipPrintToNext = () => {
    const nextNum = printPrompt.nextNumero || numero + 1;
    setPrintPrompt((prev) => ({ ...prev, isOpen: false }));
    openInvoiceEditor();
    resetToNewInvoice(nextNum);
    addToast(`Listo para facturar la siguiente Factura N° ${nextNum}.`, 'info');
  };

  const handleGoToTracking = () => {
    setPrintPrompt((prev) => ({ ...prev, isOpen: false }));
    setTab('seguimiento');
  };

  const handleCreateAnotherInvoice = () => {
    handleSkipPrintToNext();
  };

  const handlePrint = () => {
    if (!isInvoiceSaved) {
      setShowValidationErrors(true);
      addToast('No se puede imprimir: Primero debe generar o guardar la factura con el botón "Generar Factura".', 'error');
      return;
    }
    triggerBrowserPrint();
  };

  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Shares invoice as genuine vector PDF to WhatsApp, Mail, Gmail, iOS Files app, or downloads
  const handleSharePdf = async () => {
    if (!isInvoiceSaved) {
      setShowValidationErrors(true);
      addToast('Primero debe generar o guardar la factura con el botón "Generar Factura".', 'error');
      return;
    }

    setIsExportingPdf(true);
    addToast('Preparando factura en PDF para compartir...', 'info');

    try {
      const { blob, file, filename, pageCount } = generateInvoicePdfDocument({
        numero,
        fecha,
        cliente: selectedClientName,
        ruc: effectiveRuc,
        telefono,
        correo,
        direccion,
        taxRate,
        total: totalGeneral,
        items,
        notas,
      });

      const res = await shareOrDownloadInvoicePdf(
        file,
        blob,
        filename,
        `Factura N° ${numero} (${pageCount} pág.) - Industria Delili S.A.`,
        `Factura Comercial N° ${numero} (${pageCount} pág.) de Industria Delili S.A. Cliente: ${selectedClientName}`
      );

      if (res.action === 'shared') {
        addToast(`Factura PDF (${pageCount} pág.) lista para compartir por WhatsApp, correo o guardar en Archivos.`, 'success');
      } else if (res.action === 'downloaded') {
        addToast(`Documento PDF "${filename}" (${pageCount} pág.) descargado con éxito.`, 'success');
      }
    } catch (err) {
      console.error('Error al compartir PDF:', err);
      addToast('No se pudo abrir el menú de compartir. Descargando copia en PDF...', 'error');
      handleDownloadPdf();
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Direct download of the authentic vector PDF
  const handleDownloadPdf = () => {
    if (!isInvoiceSaved) {
      setShowValidationErrors(true);
      addToast('Primero debe generar o guardar la factura con el botón "Generar Factura".', 'error');
      return;
    }

    try {
      const { blob, filename, pageCount } = generateInvoicePdfDocument({
        numero,
        fecha,
        cliente: selectedClientName,
        ruc: effectiveRuc,
        telefono,
        correo,
        direccion,
        taxRate,
        total: totalGeneral,
        items,
        notas,
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 20000);

      addToast(`Factura PDF "${filename}" (${pageCount} pág.) descargada exitosamente.`, 'success');
    } catch (err) {
      console.error('Error al descargar PDF:', err);
      addToast('No se pudo generar la descarga del PDF.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top action toolbar (hidden when printing) */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-200/80 gap-3 no-print">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              {isInvoiceSaved ? `Consulta de Factura Oficial` : `Generador de Factura`}
            </h2>
            {isInvoiceSaved ? (
              <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center gap-1.5 shadow-2xs">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Factura Emitida (Inalterable)
              </span>
            ) : (
              <span className="text-[11px] font-semibold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md border border-indigo-200">
                Nueva Factura
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {isInvoiceSaved
              ? 'Factura comercial registrada en el sistema. Documento emitido inalterable; listo para consultar, compartir o imprimir.'
              : 'Emite facturas comerciales de Industria Delili S.A. con cálculo de ITBMS y pase a producción.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              openInvoiceEditor();
              resetToNewInvoice();
            }}
            className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl transition-colors cursor-pointer border border-slate-200"
            title="Iniciar una nueva factura en blanco"
          >
            <Plus className="w-4 h-4 text-indigo-600" />
            <span>Factura en Blanco</span>
          </button>

          {isInvoiceSaved ? (
            <div className="inline-flex items-center gap-1.5 bg-slate-50 text-slate-600 text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl border border-slate-200 cursor-default">
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>Factura Inalterable</span>
            </div>
          ) : (
            <button
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Generar Factura</span>
            </button>
          )}

          {/* Botón Compartir Factura en PDF (WhatsApp, Correo, Guardar en Archivos) */}
          <button
            type="button"
            onClick={handleSharePdf}
            disabled={!isInvoiceSaved || isExportingPdf}
            className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-xl transition-all shadow-xs ${
              isInvoiceSaved
                ? 'bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white cursor-pointer active:scale-95'
                : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-80'
            }`}
            title={
              isInvoiceSaved
                ? 'Compartir factura en PDF por WhatsApp, correo o guardar en Archivos de iPhone'
                : 'Debe generar o guardar la factura antes de compartirla'
            }
          >
            {isExportingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
            <span>Compartir PDF</span>
          </button>

          {/* Botón Descargar archivo PDF */}
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!isInvoiceSaved}
            className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl transition-all shadow-xs ${
              isInvoiceSaved
                ? 'bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white cursor-pointer active:scale-95'
                : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-80'
            }`}
            title={
              isInvoiceSaved
                ? 'Descargar archivo PDF oficial en el dispositivo'
                : 'Debe generar o guardar la factura antes de descargarla'
            }
          >
            <Download className="w-4 h-4" />
            <span>Descargar PDF</span>
          </button>

          {/* Botón Imprimir (diálogo nativo o impresora) */}
          <button
            type="button"
            onClick={handlePrint}
            disabled={!isInvoiceSaved}
            className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl transition-all shadow-xs ${
              isInvoiceSaved
                ? 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer active:scale-95'
                : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-80'
            }`}
            title={
              isInvoiceSaved
                ? 'Imprimir comprobante oficial en impresora física o diálogo del sistema'
                : 'Impresión bloqueada: Debe generar o guardar la factura antes de imprimir'
            }
          >
            {isInvoiceSaved ? (
              <Printer className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4 text-slate-400" />
            )}
            <span>Imprimir</span>
          </button>

          <button
            onClick={() => setTab('seguimiento')}
            className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>
        </div>
      </div>

      {/* Info notice when invoice has not been saved/generated yet */}
      {!isInvoiceSaved && (
        <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 text-amber-800 px-4 py-2.5 rounded-xl text-xs no-print">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Factura en borrador (N° #{numero}):</strong> No se permite imprimir comprobantes sin haber generado y guardado la factura oficialmente.
            </span>
          </div>
          <span className="text-[11px] font-semibold text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-md hidden sm:inline-block">
            Presione "Generar Factura"
          </span>
        </div>
      )}

      {/* Action banner when invoice is officially saved */}
      {isInvoiceSaved && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-xl text-xs no-print">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>Factura N° #{numero} emitida:</strong> Documento oficial listo para imprimir comprobante en papel o exportar PDF.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              openInvoiceEditor();
              resetToNewInvoice(numero + 1);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-2xs transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Facturar Siguiente (N° #{numero + 1})</span>
          </button>
        </div>
      )}

      {/* Official Invoice Sheet Paper (Matches print area with @media print) */}
      <div
        id="factura-print-area"
        className={`bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-6 lg:p-8 shadow-sm max-w-3xl mx-auto space-y-5 sm:space-y-6 text-slate-800 font-sans ${
          !isInvoiceSaved ? 'invoice-not-saved' : ''
        }`}
      >
        {/* Document Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-start border-b border-slate-200 pb-4 sm:pb-5 gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-base shadow-xs print:border print:border-black shrink-0">
                D
              </div>
              <h2 className="text-lg sm:text-2xl font-black text-indigo-950 tracking-tight uppercase">
                Industria Delili S.A.
              </h2>
            </div>
            <p className="text-xs text-slate-600 font-medium">
              RUC: <span className="font-semibold text-slate-900">15566924-2-2018 DV 44</span> · Tel: 238-0925 / 0926
            </p>
            <p className="text-xs text-slate-500">
              Urb. Bella Vista, Calle Aquilino De la Guardia, Ciudad de Panamá
            </p>
            <p className="text-xs text-slate-500">
              ventas@delilipanama.com · www.delili.com
            </p>
          </div>

          <div className="text-left sm:text-right w-full sm:w-auto bg-slate-50 sm:bg-transparent p-3 sm:p-0 rounded-xl border sm:border-0 border-slate-200">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 tracking-wider uppercase mb-1">
              FACTURA COMERCIAL
            </h3>
            <div className="flex items-center justify-between sm:justify-end gap-2 text-xs">
              <span className="font-bold text-slate-600">No. Factura:</span>
              {isReadOnly ? (
                <span className="font-bold text-indigo-700 text-sm font-tabular">
                  #{numero}
                </span>
              ) : (
                <input
                  type="number"
                  value={numero}
                  onChange={(e) => setNumero(parseInt(e.target.value) || 0)}
                  className="w-24 border border-slate-300 rounded-lg px-2 py-0.5 text-center font-bold text-indigo-600 font-tabular bg-white text-xs focus:outline-indigo-500"
                />
              )}
            </div>
            <div className="flex items-center justify-between sm:justify-end gap-2 text-xs mt-1.5 sm:mt-1">
              <span className="font-medium text-slate-600">Fecha de Emisión:</span>
              {isReadOnly ? (
                <span className="font-semibold text-slate-800 font-tabular">{fecha}</span>
              ) : (
                <input
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="border border-slate-300 rounded-lg px-2 py-0.5 text-xs bg-white text-slate-800 font-tabular focus:outline-indigo-500"
                />
              )}
            </div>
          </div>
        </div>

        {/* Client & Billing Information Block */}
        {isReadOnly ? (
          <div className="bg-slate-50/90 p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3.5">
            {/* Cliente / Razón Social */}
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">
                Cliente / Razón Social:
              </span>
              <div className="text-sm sm:text-base font-black text-slate-900 tracking-tight font-tabular">
                {selectedClientName ? (
                  effectiveRuc ? `${selectedClientName} / ${effectiveRuc}` : selectedClientName
                ) : (
                  <span className="text-slate-400 font-normal">Cliente no asignado</span>
                )}
              </div>
            </div>

            {/* Separador sutil */}
            <div className="border-t border-slate-200/80" />

            {/* Fila de Contacto: Teléfono, Correo y Dirección claramente jerarquizados */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-white/80 rounded-xl p-2.5 border border-slate-200/80">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                  Teléfono:
                </span>
                <span className="text-xs font-bold text-slate-900 font-tabular block">
                  {telefono || '-'}
                </span>
              </div>

              <div className="bg-white/80 rounded-xl p-2.5 border border-slate-200/80">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                  Correo Electrónico:
                </span>
                <span className="text-xs font-bold text-slate-900 font-tabular truncate block" title={correo}>
                  {correo || '-'}
                </span>
              </div>

              <div className="bg-white/80 rounded-xl p-2.5 border border-slate-200/80 sm:col-span-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                  Dirección:
                </span>
                <span className="text-xs font-medium text-slate-900 leading-snug block">
                  {direccion || '-'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-slate-50/70 p-3.5 sm:p-4 rounded-xl border border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                Cliente / Razón Social: <span className="text-rose-500 print:hidden">*</span>
              </label>
              <div>
                <select
                  value={selectedClientName}
                  onChange={(e) => handleClientChange(e.target.value)}
                  className={`w-full rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold transition-colors focus:outline-indigo-500 cursor-pointer ${
                    showValidationErrors && !selectedClientName.trim()
                      ? 'border-2 border-rose-500 bg-rose-50/60 text-rose-900 ring-2 ring-rose-200'
                      : 'border border-slate-300 text-slate-800'
                  }`}
                >
                  <option value="">Seleccione un cliente registrado...</option>
                  {clientes.map((c) => (
                    <option key={c.id} value={c.nombre}>
                      {c.nombre} {c.ruc ? `(${c.ruc})` : ''}
                    </option>
                  ))}
                </select>
                {selectedClientName ? (
                  <div className="text-[11px] text-slate-700 font-semibold font-tabular mt-1.5 flex items-center gap-1.5">
                    <span className="text-slate-500 font-normal">Identificación:</span>
                    <span className="bg-slate-100 text-slate-900 font-bold px-2 py-0.5 rounded border border-slate-200">
                      {selectedClientName}{effectiveRuc ? ` / ${effectiveRuc}` : ''}
                    </span>
                  </div>
                ) : null}
                {showValidationErrors && !selectedClientName.trim() && (
                  <p className="text-[11px] font-semibold text-rose-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    Campo obligatorio: Seleccione el cliente
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                Teléfono de Contacto:
              </label>
              <input
                type="text"
                placeholder="Teléfono"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white text-slate-800 font-tabular focus:outline-indigo-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                Correo Electrónico:
              </label>
              <input
                type="email"
                placeholder="correo@empresa.com"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white text-slate-800 focus:outline-indigo-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                Dirección de Entrega:
              </label>
              <input
                type="text"
                placeholder="Dirección de entrega o comercial"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white text-slate-800 focus:outline-indigo-500"
              />
            </div>
          </div>
        )}

        {/* Desktop & Tablet Line Items Table (also used strictly when printing) */}
        <div className="hidden sm:block print:block overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[500px]">
            <thead className="bg-slate-100 text-slate-700 uppercase text-[10px] tracking-wider border-b border-slate-200 font-bold">
              <tr>
                <th className="py-2.5 px-3">Descripción del Producto / Servicio</th>
                <th className="py-2.5 px-3 w-20 text-center">Cant.</th>
                <th className="py-2.5 px-3 w-24 text-right">P. Unit ($)</th>
                <th className="py-2.5 px-3 w-24 text-right">Total ($)</th>
                {!isReadOnly && <th className="py-2.5 px-2 w-10 text-center no-print"></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((item, idx) => {
                const lineTotal = item.cant * item.pu;
                const isItemEmpty = !item.producto.trim();
                const isQtyInvalid = !item.cant || item.cant <= 0;

                if (isReadOnly) {
                  return (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{item.producto}</td>
                      <td className="py-2.5 px-3 text-center text-slate-700 font-tabular">{item.cant}</td>
                      <td className="py-2.5 px-3 text-right text-slate-700 font-tabular">
                        ${Number(item.pu).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 font-tabular">
                        ${lineTotal.toFixed(2)}
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3">
                      <select
                        value={item.producto}
                        onChange={(e) => handleProductChange(idx, e.target.value)}
                        className={`w-full rounded-lg px-2.5 py-1.5 text-xs bg-white font-medium transition-colors focus:outline-indigo-500 cursor-pointer shadow-2xs ${
                          showValidationErrors && isItemEmpty
                            ? 'border-2 border-rose-500 bg-rose-50/60 text-rose-900 ring-2 ring-rose-200'
                            : 'border border-slate-300 text-slate-800'
                        }`}
                      >
                        <option value="">Seleccione producto del catálogo...</option>
                        {Array.from(new Set(productos.map((p) => p.categoria))).map((cat) => (
                          <optgroup key={cat} label={cat}>
                            {productos
                              .filter((p) => p.categoria === cat)
                              .map((p) => {
                                const isDuplicate =
                                  selectedProductsSet.has(p.producto.trim().toLowerCase()) &&
                                  p.producto.trim().toLowerCase() !== item.producto.trim().toLowerCase();

                                return (
                                  <option
                                    key={p.id}
                                    value={p.producto}
                                    disabled={isDuplicate}
                                    className={isDuplicate ? 'text-slate-400 bg-slate-100 italic' : ''}
                                  >
                                    {p.producto} — ${Number(p.precio).toFixed(2)}{' '}
                                    {p.minima ? `(Mín: ${p.minima})` : ''}
                                    {isDuplicate ? ' — [YA AGREGADO]' : ''}
                                  </option>
                                );
                              })}
                          </optgroup>
                        ))}
                      </select>
                      {showValidationErrors && isItemEmpty && (
                        <span className="text-[10px] text-rose-600 font-semibold block mt-0.5">
                          * Seleccione un producto o elimine la fila
                        </span>
                      )}
                    </td>

                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min="1"
                        value={item.cant}
                        onChange={(e) => handleQuantityChange(idx, parseInt(e.target.value) || 1)}
                        className={`w-full rounded-lg px-2 py-1 text-center text-xs font-tabular font-semibold focus:outline-indigo-500 bg-white ${
                          showValidationErrors && isQtyInvalid
                            ? 'border-2 border-rose-500 bg-rose-50 text-rose-900 ring-2 ring-rose-200'
                            : 'border border-slate-300'
                        }`}
                      />
                    </td>

                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.pu}
                        onChange={(e) => handlePriceChange(idx, parseFloat(e.target.value) || 0)}
                        onBlur={() => handlePriceBlur(idx)}
                        className="w-full border border-slate-300 rounded-lg px-2 py-1 text-right text-xs font-tabular focus:outline-indigo-500 bg-white"
                      />
                    </td>

                    <td className="py-2 px-3 text-right font-bold text-slate-900 font-tabular">
                      ${lineTotal.toFixed(2)}
                    </td>

                    <td className="py-2 px-2 text-center no-print">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Eliminar fila"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile-Friendly Line Items Card View (< sm:hidden, hidden when printing) */}
        <div className="sm:hidden print:hidden space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700 uppercase tracking-wider pb-1 border-b border-slate-200">
            <span>Productos a Facturar ({items.length})</span>
            <span className="text-[11px] font-normal text-slate-500">Móvil</span>
          </div>

          {items.map((item, idx) => {
            const lineTotal = item.cant * item.pu;
            const isItemEmpty = !item.producto.trim();
            const isQtyInvalid = !item.cant || item.cant <= 0;

            if (isReadOnly) {
              return (
                <div
                  key={idx}
                  className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1.5"
                >
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-bold text-slate-900">{item.producto || '—'}</span>
                    <span className="font-bold text-indigo-700 font-tabular">
                      ${lineTotal.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 font-tabular">
                    <span>Cantidad: {item.cant}</span>
                    <span>P. Unit: ${Number(item.pu).toFixed(2)}</span>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={idx}
                className="bg-slate-50/90 p-3 rounded-xl border border-slate-200 space-y-2 text-xs"
              >
                {/* Product Select & Delete Header */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-600 text-[11px] uppercase">
                    Línea #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(idx)}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Eliminar producto"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <select
                    value={item.producto}
                    onChange={(e) => handleProductChange(idx, e.target.value)}
                    className={`w-full rounded-lg px-2.5 py-2 text-xs bg-white font-medium transition-colors focus:outline-indigo-500 cursor-pointer shadow-2xs ${
                      showValidationErrors && isItemEmpty
                        ? 'border-2 border-rose-500 bg-rose-50/60 text-rose-900 ring-2 ring-rose-200'
                        : 'border border-slate-300 text-slate-800'
                    }`}
                  >
                    <option value="">Seleccione producto...</option>
                    {Array.from(new Set(productos.map((p) => p.categoria))).map((cat) => (
                      <optgroup key={cat} label={cat}>
                        {productos
                          .filter((p) => p.categoria === cat)
                          .map((p) => {
                            const isDuplicate =
                              selectedProductsSet.has(p.producto.trim().toLowerCase()) &&
                              p.producto.trim().toLowerCase() !== item.producto.trim().toLowerCase();

                            return (
                              <option
                                key={p.id}
                                value={p.producto}
                                disabled={isDuplicate}
                                className={isDuplicate ? 'text-slate-400 bg-slate-100 italic' : ''}
                              >
                                {p.producto} — ${Number(p.precio).toFixed(2)}{' '}
                                {p.minima ? `(Mín: ${p.minima})` : ''}
                                {isDuplicate ? ' — [YA AGREGADO]' : ''}
                              </option>
                            );
                          })}
                      </optgroup>
                    ))}
                  </select>
                  {showValidationErrors && isItemEmpty && (
                    <span className="text-[10px] text-rose-600 font-semibold block mt-1">
                      * Campo obligatorio: Seleccione un producto
                    </span>
                  )}
                </div>

                {/* Mobile 3-column grid for Cant, P.Unit, and Total */}
                <div className="grid grid-cols-3 gap-2 pt-1 items-end">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">
                      Cant.
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={item.cant}
                      onChange={(e) => handleQuantityChange(idx, parseInt(e.target.value) || 1)}
                      className={`w-full rounded-lg px-2 py-1.5 text-center text-xs font-tabular font-semibold focus:outline-indigo-500 bg-white ${
                        showValidationErrors && isQtyInvalid
                          ? 'border-2 border-rose-500 bg-rose-50 text-rose-900'
                          : 'border border-slate-300'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">
                      P. Unit ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={item.pu}
                      onChange={(e) => handlePriceChange(idx, parseFloat(e.target.value) || 0)}
                      onBlur={() => handlePriceBlur(idx)}
                      className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-right text-xs font-tabular focus:outline-indigo-500 bg-white"
                    />
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">
                      Total
                    </span>
                    <div className="text-sm font-bold text-indigo-700 font-tabular py-1">
                      ${lineTotal.toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add item button */}
        {!isReadOnly && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 no-print">
            <button
              type="button"
              onClick={handleAddItem}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-indigo-700 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 active:bg-indigo-200 px-3.5 py-2 rounded-xl transition-colors cursor-pointer border border-indigo-200/80 shadow-2xs"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar Otra Línea de Producto</span>
            </button>
            <span className="text-[11px] text-slate-400 font-medium text-center sm:text-right">
              {items.filter((i) => i.producto.trim() !== '').length} producto(s) en factura
            </span>
          </div>
        )}

        {/* Calculation Summary Block */}
        <div className="flex flex-col sm:flex-row justify-between items-start pt-4 border-t border-slate-200 gap-4">
          <div className="flex-1 w-full sm:max-w-xs text-xs space-y-1.5">
            <span className="font-bold text-slate-700 uppercase tracking-wider block">
              Notas u Observaciones:
            </span>
            {isReadOnly ? (
              <p className="text-slate-600 italic">{notas || 'Ninguna observación especial.'}</p>
            ) : (
              <textarea
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Observaciones de entrega, número de orden de compra o condiciones..."
                className="w-full border border-slate-300 rounded-lg p-2 text-xs bg-white text-slate-700 resize-none h-18 focus:outline-indigo-500"
              />
            )}
          </div>

          <div className="w-full sm:w-64 space-y-2 bg-slate-50/80 p-3.5 rounded-xl border border-slate-200 text-xs">
            <div className="flex justify-between items-center text-slate-600">
              <span className="font-medium">Subtotal Neto:</span>
              <span className="font-bold font-tabular text-slate-900">${subtotal.toFixed(2)}</span>
            </div>

            <div className="flex justify-between items-center text-slate-600 pt-1 border-t border-slate-200/60">
              <div className="flex items-center gap-1.5">
                <span className="font-medium">ITBMS / Impuesto:</span>
                {isReadOnly ? (
                  <span className="font-bold text-slate-700 font-tabular">({taxRate}%)</span>
                ) : (
                  <select
                    value={taxRate}
                    onChange={(e) => setTaxRate(Number(e.target.value))}
                    className="border border-slate-300 rounded px-1.5 py-0.5 text-xs bg-white font-semibold"
                  >
                    <option value={0}>0%</option>
                    <option value={7}>7%</option>
                    <option value={10}>10%</option>
                    <option value={15}>15%</option>
                  </select>
                )}
              </div>
              <span className="font-bold font-tabular text-slate-900">${taxAmount.toFixed(2)}</span>
            </div>

            <div className="flex justify-between items-center text-sm font-black text-slate-950 pt-2 border-t border-slate-300">
              <span>TOTAL A PAGAR:</span>
              <span className="text-indigo-600 font-tabular text-base">
                ${totalGeneral.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* Banking and Account Footnote */}
        <div className="pt-4 border-t border-slate-200 text-[11px] text-slate-600 flex flex-col sm:flex-row justify-between items-center gap-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900">Industrias Delili S.A.</span>
          </div>
          <div className="bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200 font-medium text-slate-700">
            Banco General · Ahorros · <span className="font-tabular font-bold">04-72-98-801371-6</span>
          </div>
        </div>
      </div>

      {/* Modal: ¿Desea imprimir la factura generada? */}
      {printPrompt.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150 no-print">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    ¿Desea imprimir la factura generada?
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Factura N° #{printPrompt.numero} registrada con éxito
                  </p>
                </div>
              </div>
              <button
                onClick={handleSkipPrintToNext}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                title="Cerrar y pasar a la siguiente factura"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Invoice summary preview box */}
            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-1.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Cliente:</span>
                <span className="font-bold text-slate-900">{printPrompt.cliente}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Total a Pagar:</span>
                <span className="font-extrabold text-indigo-600 font-tabular text-sm">
                  ${printPrompt.total.toFixed(2)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200/60 text-[11px] text-emerald-700 font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Órdenes enviadas automáticamente al Registro de Producción.</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              La factura ha sido registrada oficialmente en el sistema. Puede imprimir o guardar el comprobante en PDF de inmediato.
            </p>

            {/* Actions */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={async () => {
                  setPrintPrompt((prev) => ({ ...prev, isOpen: false }));
                  await handleSharePdf();
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Share2 className="w-4 h-4" />
                )}
                <span>Compartir Factura en PDF (WhatsApp / Correo / Archivos)</span>
              </button>

              <div className="flex flex-col sm:grid sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleConfirmPrint}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer border border-slate-300"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-700" />
                  <span>Imprimir Comprobante</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPrintPrompt((prev) => ({ ...prev, isOpen: false }));
                    handleDownloadPdf();
                  }}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors cursor-pointer border border-indigo-200"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Descargar Archivo PDF</span>
                </button>
              </div>

              <div className="flex flex-col sm:grid sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleSkipPrintToNext}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-slate-600" />
                  <span>Facturar N° #{printPrompt.nextNumero}</span>
                </button>

                <button
                  type="button"
                  onClick={handleGoToTracking}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                  <span>Ir a Seguimiento</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
