import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, Download, FileText, RefreshCw, Loader2, List, Link2, LogIn, LogOut, Table } from 'lucide-react';
import { generateStudentSatisfactionPDF } from '../../utils/studentSatisfactionPdfGenerator';
import { generateBlankStudentSatisfactionPDF } from '../../utils/blankStudentSatisfactionPdfGenerator';
import { useGoogleLogin } from '@react-oauth/google';
import {
    initGoogleAuth,
    requestAccessToken,
    isAuthenticated,
    revokeAccess,
    getSpreadsheetsList,
    getSpreadsheetData,
    extractSpreadsheetId,
    getPublicSpreadsheetData
} from '../../lib/googleSheetsService';


const StudentSatisfaction = () => {
    const [file, setFile] = useState(null);
    const [processedData, setProcessedData] = useState(() => {
        try {
            const saved = localStorage.getItem('satisfaction_processedData');
            return saved ? JSON.parse(saved) : null;
        } catch { return null; }
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [step, setStep] = useState(() => {
        return localStorage.getItem('satisfaction_step') || 'upload';
    });
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
    const [showSuggestions, setShowSuggestions] = useState(true);

    // Google Sheets States
    const [showSheetsModal, setShowSheetsModal] = useState(false);
    const [sheetsAccessToken, setSheetsAccessToken] = useState(null);
    const [spreadsheetsList, setSpreadsheetsList] = useState([]);
    const [loadingSheets, setLoadingSheets] = useState(false);
    const [manualSheetUrl, setManualSheetUrl] = useState('');
    const [sheetsTab, setSheetsTab] = useState('auto'); // 'auto' or 'manual'

    const [showFormBuilder, setShowFormBuilder] = useState(false);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [formUrl, setFormUrl] = useState('');
    const [accessToken, setAccessToken] = useState(null);
    const [formConfig, setFormConfig] = useState({
        title: 'نموذج استبيان قياس رضا الطلاب',
        description: 'السادة / الطلاب ...تحية طيبة و بعد\nتقوم لجنة القياس والتقويم بقياس آراء الطلاب سنويا تجاه البرنامج استرشادا بنموذج الهيئة القومية لضمان جودة التعليم والاعتماد، نرجو من سيادتكم الإجابة على عبارات الاستبيان بوضع علامة (√) امام العبارة التي تناسب رأيكم مع ابداء اية مقترحات اخرى.',
        sections: [
            {
                title: 'استبيان قياس رأي الطالب',
                questions: [
                    {
                        title: 'المستوى',
                        type: 'level',
                        options: ['الثالث', 'الرابع']
                    },
                    {
                        title: 'أولاً: سياسات القبول والتحويل والتوزيع',
                        type: 'header'
                    },
                    {
                        title: 'توجد معلومات كافية عن شروط واجراءات قبول وتسجيل وتوزيع الطلاب في (دليل الطالب/الموقع الإلكترونى).',
                        type: 'choice'
                    },
                    {
                        title: 'تتم إجراءات القبول والتسجيل ودفع المصاريف بدقة فى الوقت المناسب.',
                        type: 'choice'
                    },
                    {
                        title: 'ثانياً: الإلتزام بمحتوى ومواعيد المحاضرات',
                        type: 'header'
                    },
                    {
                        title: 'يلتزم المحاضر بتوقيت وزمن المحاضرة والتطبيقات العملية.',
                        type: 'choice'
                    },
                    {
                        title: 'ثالثاً: طرق التدريس وتكنولوجيا التعليم',
                        type: 'header'
                    },
                    {
                        title: 'يستخدم المحاضر الوسائل التعليمية المناسبة مثل الداتا شو والسبورة.',
                        type: 'choice'
                    },
                    {
                        title: 'طرق التدريس متنوعة وتكسبني المعلومات اللازمة.',
                        type: 'choice'
                    },
                    {
                        title: 'رابعاً: اسلوب معاملة أعضاء هيئة التدريس ومعاونيهم',
                        type: 'header'
                    },
                    {
                        title: 'يتم التعامل بإحترام مع الطلاب وتوجيههم التوجيه المناسب.',
                        type: 'choice'
                    },
                    {
                        title: 'خامساً: البيئة التعليمية للبرنامج',
                        type: 'header'
                    },
                    {
                        title: 'البيئة التعليمية ملائمة من حيث التجهيزات وتوافر وسائل تعليمية.',
                        type: 'choice'
                    },
                    {
                        title: 'تناسب الإضاءة والتهوية والنظافة.',
                        type: 'choice'
                    },
                    {
                        title: 'سادساً: التدريب الميدانى',
                        type: 'header'
                    },
                    {
                        title: 'تتنوع الجهات التى يتم تدريب الطلاب بها.',
                        type: 'choice'
                    },
                    {
                        title: 'يشرف الكليةوجهات التدريب على التدريب الميدانى.',
                        type: 'choice'
                    },
                    {
                        title: 'يتم قياس رأى الطلاب فى فاعلية التدريب الميدانى.',
                        type: 'choice'
                    },
                    {
                        title: 'يساعد التدريب الميدانى بفاعلية فى اكتساب المهارات المهنية والعامة.',
                        type: 'choice'
                    },
                    {
                        title: 'يقوم المشرفين بتقييم التدريب الميدانى من خلال تقارير متابعة.',
                        type: 'choice'
                    },
                    {
                        title: 'سابعاً: المختبرات والمعامل وقاعات التدريس',
                        type: 'header'
                    },
                    {
                        title: 'تتناسب تجهيزات المعامل والقاعات مع إحتياجات التدريب العملى.',
                        type: 'choice'
                    },
                    {
                        title: 'تتوفر بالقاعات الدراسية خدمات الإنترنت والداتا شو.',
                        type: 'choice'
                    },
                    {
                        title: 'ثامناً: أساليب التعليم والتعلم وتوجهات وفاعلية التعلم الذاتى',
                        type: 'header'
                    },
                    {
                        title: 'يتم تشجيع الطلاب على انشطة التعلم الذاتي.',
                        type: 'choice'
                    },
                    {
                        title: 'تتوافرالمصادر المختلفة للتعلم الذاتي من مكتبة ونت ومراجع.',
                        type: 'choice'
                    },
                    {
                        title: 'أساليب التعليم والتعلم متنوعه وحديثة.',
                        type: 'choice'
                    },
                    {
                        title: 'تاسعاً: الإرشاد الأكاديمى / الساعات المكتبية',
                        type: 'header'
                    },
                    {
                        title: 'تسهم الساعات المكتبية في فهم بعض النقاط الغير واضحة بالمحاضرة أو الدروس العملية .',
                        type: 'choice'
                    },
                    {
                        title: 'يتوافر مرشد أكاديمي يساعدك في إختيار المقررات ودعمك أكاديميا.',
                        type: 'choice'
                    },
                    {
                        title: 'عاشراً: الأعمال الفصلية',
                        type: 'header'
                    },
                    {
                        title: 'يكلف المحاضر الطلاب بأعمال فصلية تحقق أهداف المقرر.',
                        type: 'choice'
                    },
                    {
                        title: 'تتنوع تكليفات أنشطة الأعمال الفصلية.',
                        type: 'choice'
                    },
                    {
                        title: 'الحادى عشر: الدروس الخصوصية',
                        type: 'header'
                    },
                    {
                        title: 'لا توجد ظاهرة الدروس الخصوصية بالكلية.',
                        type: 'choice'
                    },
                    {
                        title: 'يتعامل الكليةمع مشكلة الدروس الخصوصية ويمنعها.',
                        type: 'choice'
                    },
                    {
                        title: 'الثانى عشر: الكتاب الجامعى',
                        type: 'header'
                    },
                    {
                        title: 'سعر الكتب مناسبة.',
                        type: 'choice'
                    },
                    {
                        title: 'يتوافر الكتاب مع بداية الفصل الدراسى.',
                        type: 'choice'
                    },
                    {
                        title: 'الثالث عشر: الكثافة العددية',
                        type: 'header'
                    },
                    {
                        title: 'أعداد الطلاب بالمحاضرة مناسب مع قاعات التدريس .',
                        type: 'choice'
                    },
                    {
                        title: 'تناسب المعامل الدراسية مع أعداد الطلاب بالسكشن.',
                        type: 'choice'
                    },
                    {
                        title: 'الرابع عشر: الأساليب المستخدمة في تقويم مخرجات التعليم والتعلم',
                        type: 'header'
                    },
                    {
                        title: 'تتضمن ورقة الاسئلة الدرجة الكلية وتوزيع الدرجات على الأسئلة.',
                        type: 'choice'
                    },
                    {
                        title: 'تتنوع الأسئلة بالورقة الإمتحانية (إختيار من متعدد، صح وخطأ، وتخللها حل مسائل...إلخ).',
                        type: 'choice'
                    },
                    {
                        title: 'تقيس أسئلة المقرر مخرجات التعلم (المعرفة والفهم والمهارات الذهنية) وتراعي الفروق بين الطالب الجيد والضعيف.',
                        type: 'choice'
                    },
                    {
                        title: 'جدول الإمتحانات مناسب وترتيب المواد يسمح بمراجعة المقررات.',
                        type: 'choice'
                    },
                    {
                        title: 'الخامس عشر: الأنشطة الطلابية',
                        type: 'header'
                    },
                    {
                        title: 'يتوافر بالكليةأنشطة رياضية وثقافية وترفيهية وإجتماعية.',
                        type: 'choice'
                    },
                    {
                        title: 'تتوافر الأماكن المناسبة لممارسة الأنشطة الطلابية.',
                        type: 'choice'
                    },
                    {
                        title: 'يوجد تشجيع وتحفيز المتفوقين فى الأنشطة الطلابية.',
                        type: 'choice'
                    },
                    {
                        title: 'السادس عشر: المنح الدراسية',
                        type: 'header'
                    },
                    {
                        title: 'يقدم الكليةمنح مادية للمتفوقين أكاديمياً ورياضياً',
                        type: 'choice'
                    },
                    {
                        title: 'السابع عشر: تشجيع التفوق والتميز',
                        type: 'header'
                    },
                    {
                        title: 'يتم تشجيع وتحفيز المتميزين ماديا ومعنويا في الأنشطة المختلفة.',
                        type: 'choice'
                    },
                    {
                        title: 'الثامن عشر: إتاحة المعلومات',
                        type: 'header'
                    },
                    {
                        title: 'تتوافر بالموقع الالكتروني معلومات كافية عن الكلية.',
                        type: 'choice'
                    },
                    {
                        title: 'يوجد دليل للطلاب يتضمن معلومات كافية.',
                        type: 'choice'
                    },
                    {
                        title: 'التاسع عشر: سياسات عدم التمييز والعدالة',
                        type: 'header'
                    },
                    {
                        title: 'يوجد نظام التظلم من نتائج الامتحانات.',
                        type: 'choice'
                    },
                    {
                        title: 'يساوي الكليةبين الطلاب في التقويم والامتحانات.',
                        type: 'choice'
                    },
                    {
                        title: 'العشرون: التسهيلات المتاحة بالمكتبة',
                        type: 'header'
                    },
                    {
                        title: 'تتوافر بالمكتبة لوحات إرشادية ونشرات تعريفية بالإجراءات المتبعة.',
                        type: 'choice'
                    },
                    {
                        title: 'ساعات العمل بالمكتبة مناسبة لوقتك وجدولك.',
                        type: 'choice'
                    },
                    {
                        title: 'الحادي والعشرون: فاعلية المشاركة فى اللجان والأنشطة الخاصة بالبرنامج',
                        type: 'header'
                    },
                    {
                        title: 'يشارك الطلاب بفاعلية في اللجان المعنية بالطلاب.',
                        type: 'choice'
                    },
                    {
                        title: 'اطرح مقترحاتي وتوضع في الاعتبار وتتم دراستها والاستفادة منها.',
                        type: 'choice'
                    },
                    {
                        title: 'الثاني والعشرون: مصداقية إدارة البرنامج',
                        type: 'header'
                    },
                    {
                        title: 'تتسم القيادة الأكاديمية بالمصداقية في أي قرارات تتعلق بالطلاب.',
                        type: 'choice'
                    },
                    {
                        title: 'الثالث والعشرون: الشكاوى والمقترحات',
                        type: 'header'
                    },
                    {
                        title: 'توجد آلية معلنة لتلقى ومتابعة شكاوى الطلاب ومقترحاتهم.',
                        type: 'choice'
                    },
                    {
                        title: 'يتم إخطار الطلاب بنتيجة شكواهم.',
                        type: 'choice'
                    },
                    {
                        title: 'الرابع والعشرون: الخدمات المقدمة للمتعثرين دراسياً',
                        type: 'header'
                    },
                    {
                        title: 'يوجد دعم وتوجيه للطلاب الراسبين وفق ظروفهم وإحتياجاتهم',
                        type: 'choice'
                    },
                    {
                        title: 'الخامس والعشرون: الخدمات المقدمة لذوى الإحتياجات الخاصة',
                        type: 'header'
                    },
                    {
                        title: 'تتوافر دورات مياه خاصة بذوى الاحتياجات الخاصة .',
                        type: 'choice'
                    },
                    {
                        title: 'تتوافر انشاءات ومنحدرات خاصة بذوى الاحتياجات الخاصة.',
                        type: 'choice'
                    },
                    {
                        title: 'أية مقترحات أخرى',
                        type: 'text',
                        required: false
                    }
                ]
            }
        ]
    });

    const createGoogleForm = useGoogleLogin({
        scope: 'https://www.googleapis.com/auth/forms.body',
        onSuccess: (tokenResponse) => {
            setAccessToken(tokenResponse.access_token);
            setShowFormBuilder(true);
        },
        onError: errorResponse => console.log(errorResponse),
    });

    // Handle "Create Form" button click
    const handleCreateFormClick = () => {
        if (accessToken) {
            // Already logged in, just open modal
            setShowFormBuilder(true);
        } else {
            // Need to login first
            createGoogleForm();
        }
    };

    const handleConfirmCreate = async () => {
        if (!accessToken) return;

        try {
            setLoading(true);
            setShowFormBuilder(false);

            // 1. Create a new form (API only allows title on creation)
            const createResponse = await fetch('https://forms.googleapis.com/v1/forms', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    info: {
                        title: formConfig.title,
                        documentTitle: formConfig.title
                    }
                })
            });

            if (!createResponse.ok) {
                const errorData = await createResponse.json();
                console.error('Form creation error:', errorData);
                throw new Error(`Failed to create form: ${JSON.stringify(errorData)}`);
            }
            const formData = await createResponse.json();
            const formId = formData.formId;

            // 2. Build requests for description and all questions
            const requests = [];
            let currentIndex = 0;

            // Add description if provided
            if (formConfig.description) {
                requests.push({
                    updateFormInfo: {
                        info: {
                            description: formConfig.description
                        },
                        updateMask: 'description'
                    }
                });
            }

            formConfig.sections.forEach((section, sectionIndex) => {
                // Don't add page breaks - keep everything on one page

                // Add questions for this section
                section.questions.forEach((q) => {
                    // Skip questions marked as skipInForm
                    if (q.skipInForm) return;

                    // Handle header type (text item without question)
                    if (q.type === 'header') {
                        requests.push({
                            createItem: {
                                item: {
                                    title: q.title,
                                    textItem: {}
                                },
                                location: { index: currentIndex++ }
                            }
                        });
                        return;
                    }

                    let questionBody;

                    if (q.type === 'level') {
                        // Level question with custom options
                        questionBody = {
                            choiceQuestion: {
                                type: 'RADIO',
                                options: (q.options || ['الثالث', 'الرابع']).map(opt => ({ value: opt }))
                            }
                        };
                    } else if (q.type === 'choice') {
                        // Likert scale questions
                        questionBody = {
                            choiceQuestion: {
                                type: 'RADIO',
                                options: [
                                    { value: '(1) لا اوافق بشدة' },
                                    { value: '(2) لا اوافق' },
                                    { value: '(3) محايد' },
                                    { value: '(4) اوافق' },
                                    { value: '(5) اوافق بشدة' }
                                ]
                            }
                        };
                    } else if (q.type === 'paragraph') {
                        questionBody = {
                            textQuestion: { paragraph: true }
                        };
                    } else {
                        questionBody = {
                            textQuestion: { paragraph: false }
                        };
                    }

                    // Check if question is required (default is true, except if explicitly set to false)
                    const isRequired = q.required !== false;

                    requests.push({
                        createItem: {
                            item: {
                                title: q.title,
                                questionItem: {
                                    question: {
                                        ...questionBody,
                                        required: isRequired
                                    }
                                }
                            },
                            location: { index: currentIndex++ }
                        }
                    });
                });
            });

            const updateResponse = await fetch(`https://forms.googleapis.com/v1/forms/${formId}:batchUpdate`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ requests })
            });

            if (!updateResponse.ok) {
                const errorData = await updateResponse.json();
                console.error('Batch update error:', errorData);
                throw new Error('Failed to add questions: ' + JSON.stringify(errorData));
            }

            const editUrl = `https://docs.google.com/forms/d/${formId}/edit`;
            const responderUrl = `https://docs.google.com/forms/d/${formId}/viewform`;

            // Save form URL and show success modal
            setFormUrl(responderUrl);
            setShowFormBuilder(false);
            setShowSuccessModal(true);

        } catch (err) {
            console.error(err);
            alert('حدث خطأ أثناء إنشاء النموذج: ' + err.message);
        } finally {
            setLoading(false);
            // Keep access token for future use
        }
    };

    // ... existing code ...



    // Basic data form fields
    const [basicData, setBasicData] = useState(() => {
        try {
            const saved = localStorage.getItem('satisfaction_basicData');
            return saved ? JSON.parse(saved) : {
                department: '',
                totalStudents: '',
                academicYear: '',
                reviewerName: '',
                logo: null
            };
        } catch {
            return {
                department: '',
                totalStudents: '',
                academicYear: '',
                reviewerName: '',
                logo: null
            };
        }
    });
    const [logoPreview, setLogoPreview] = useState(() => {
        return localStorage.getItem('satisfaction_logoPreview') || '/ERU_Logo_Final.png';
    });

    const ratingMap = {
        'موافق تماما': 5,
        'موافق': 4,
        'إلى حد ما': 3,
        'غير موافق': 2,
        'غير موافق تماما': 1,
        '(5) موافق تماما': 5,
        '(4) موافق': 4,
        '(3) إلى حد ما': 3,
        '(2) غير موافق': 2,
        '(1) غير موافق تماما': 1,
        'موافقتماما': 5,
        'غيرموافق': 2,
        'غيرموافقتماما': 1,
        // New mappings for updated form
        '(5) اوافق بشدة': 5,
        '(4) اوافق': 4,
        '(3) محايد': 3,
        '(2) لا اوافق': 2,
        '(1) لا اوافق بشدة': 1,
        'اوافق بشدة': 5,
        'اوافق': 4,
        'محايد': 3,
        'لا اوافق': 2,
        'لا اوافق بشدة': 1
    };

    const mapRating = (value) => {
        if (typeof value === 'number') return value;
        if (!value) return value;

        const valueStr = value.toString().trim();

        if (ratingMap[valueStr]) {
            return ratingMap[valueStr];
        }

        const match = valueStr.match(/\((\d+)\)/);
        if (match) {
            const num = parseInt(match[1]);
            if (num >= 1 && num <= 5) return num;
        }

        for (const [key, val] of Object.entries(ratingMap)) {
            if (valueStr.includes(key)) {
                return val;
            }
        }

        return value;
    };

    // Save state to localStorage
    useEffect(() => {
        localStorage.setItem('satisfaction_step', step);
    }, [step]);

    useEffect(() => {
        if (processedData) {
            localStorage.setItem('satisfaction_processedData', JSON.stringify(processedData));
        }
    }, [processedData]);

    useEffect(() => {
        localStorage.setItem('satisfaction_basicData', JSON.stringify(basicData));
    }, [basicData]);

    useEffect(() => {
        localStorage.setItem('satisfaction_logoPreview', logoPreview);
    }, [logoPreview]);

    // Reset isGeneratingPdf on mount (in case it got stuck)
    useEffect(() => {
        setIsGeneratingPdf(false);
    }, []);

    // Google Sheets Functions
    const handleGoogleSheetsLogin = async () => {
        try {
            setLoadingSheets(true);
            await initGoogleAuth();
            const response = await requestAccessToken();
            setSheetsAccessToken(response.access_token);

            // Fetch spreadsheets list
            const sheets = await getSpreadsheetsList();
            setSpreadsheetsList(sheets);
            setShowSheetsModal(true);
        } catch (err) {
            console.error('Google Sheets login error:', err);
            setError('حدث خطأ أثناء تسجيل الدخول بـ Google');
        } finally {
            setLoadingSheets(false);
        }
    };

    const handleSelectSpreadsheet = async (spreadsheetId) => {
        try {
            setLoading(true);
            setShowSheetsModal(false);
            setStep('processing');

            // Get data from first sheet (Form Responses)
            const rawData = await getSpreadsheetData(spreadsheetId, 'Form Responses 1');

            // If Form Responses 1 doesn't exist, try Sheet1
            let data = rawData;
            if (!data || data.length === 0) {
                data = await getSpreadsheetData(spreadsheetId, 'Sheet1');
            }

            if (!data || data.length < 2) {
                setError('لا توجد بيانات كافية في الـ Spreadsheet');
                setStep('upload');
                setLoading(false);
                return;
            }

            processSheetData(data);
        } catch (err) {
            console.error('Error fetching spreadsheet:', err);
            setError('حدث خطأ أثناء قراءة البيانات: ' + err.message);
            setStep('upload');
        } finally {
            setLoading(false);
        }
    };

    const handleManualSheetLoad = async () => {
        if (!manualSheetUrl.trim()) {
            setError('يرجى إدخال لينك الـ Spreadsheet');
            return;
        }

        const spreadsheetId = extractSpreadsheetId(manualSheetUrl);
        if (!spreadsheetId) {
            setError('لينك الـ Spreadsheet غير صحيح');
            return;
        }

        try {
            setLoading(true);
            setShowSheetsModal(false);
            setStep('processing');

            // Try to get data (public sheet first, then authenticated)
            let data;
            try {
                data = await getPublicSpreadsheetData(spreadsheetId, 'Form Responses 1');
            } catch {
                try {
                    data = await getPublicSpreadsheetData(spreadsheetId, 'Sheet1');
                } catch {
                    // If public access fails, try authenticated
                    if (sheetsAccessToken) {
                        data = await getSpreadsheetData(spreadsheetId, 'Form Responses 1');
                        if (!data || data.length === 0) {
                            data = await getSpreadsheetData(spreadsheetId, 'Sheet1');
                        }
                    } else {
                        throw new Error('الـ Spreadsheet ليس عاماً. يرجى تسجيل الدخول أو جعل الـ Sheet عاماً.');
                    }
                }
            }

            if (!data || data.length < 2) {
                setError('لا توجد بيانات كافية في الـ Spreadsheet');
                setStep('upload');
                setLoading(false);
                return;
            }

            processSheetData(data);
        } catch (err) {
            console.error('Error loading manual sheet:', err);
            setError(err.message || 'حدث خطأ أثناء قراءة البيانات');
            setStep('upload');
        } finally {
            setLoading(false);
        }
    };

    const processSheetData = (data) => {
        // Extract suggestions from column BB (index 53) - adjust based on your sheet structure
        // Usually in Google Forms responses, suggestions are in the last column
        const lastColIndex = data[0].length - 1;
        const extractedSuggestions = data.slice(1)
            .map(row => row[lastColIndex])
            .filter(item => item && item.toString().trim() !== '');
        setSuggestions(extractedSuggestions);

        // Process data - skip first 2 columns (timestamp, email usually)
        const processed = data.map(row => {
            return row.slice(2).map(cell => mapRating(cell));
        });

        setProcessedData(processed);
        setLoading(false);

        // Reset form data
        setBasicData({
            department: '',
            totalStudents: '',
            academicYear: '',
            reviewerName: '',
            logo: null
        });
        setLogoPreview('/ERU_Logo_Final.png');

        setTimeout(() => {
            setStep('form');
        }, 1500);
    };

    const [suggestions, setSuggestions] = useState([]);

    const handleFileUpload = (event) => {
        const uploadedFile = event.target.files[0];
        if (!uploadedFile) return;

        setFile(uploadedFile);
        setError('');
        setLoading(true);
        setStep('processing');

        const reader = new FileReader();

        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                const jsonData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });

                // Extract suggestions from column BB (index 53)
                // Start from index 1 to skip header
                const extractedSuggestions = jsonData.slice(1).map(row => row[53]).filter(item => item && item.toString().trim() !== '');
                setSuggestions(extractedSuggestions);

                const processed = jsonData.map(row => {
                    return row.slice(2).map(cell => mapRating(cell));
                });

                setProcessedData(processed);
                setLoading(false);

                // Reset all form data when new file is uploaded
                setBasicData({
                    department: '',
                    totalStudents: '',
                    academicYear: '',
                    reviewerName: '',
                    logo: null
                });
                setLogoPreview('/ERU_Logo_Final.png');

                setTimeout(() => {
                    setStep('form'); // Go to form instead of download
                }, 1500);
            } catch (err) {
                setError('حدث خطأ أثناء معالجة الملف. تأكد من صحة الملف.');
                setLoading(false);
                setStep('upload');
            }
        };

        reader.readAsArrayBuffer(uploadedFile);
    };

    const handleBasicDataChange = (field, value) => {
        setBasicData(prev => ({ ...prev, [field]: value }));
    };

    const handleLogoUpload = (e) => {
        const logoFile = e.target.files[0];
        if (logoFile) {
            const reader = new FileReader();
            reader.onload = (event) => {
                setLogoPreview(event.target.result);
                setBasicData(prev => ({ ...prev, logo: event.target.result }));
            };
            reader.readAsDataURL(logoFile);
        }
    };

    const handleFormSubmit = () => {
        // Calculate participation percentage
        const totalStudentsNum = parseInt(basicData.totalStudents) || 0;
        const participantsNum = processedData ? processedData.length - 1 : 0;

        setStep('download');
    };

    const handleDownloadExcel = async () => {
        if (!processedData) return;

        const workbook = new ExcelJS.Workbook();

        const dataSheet = workbook.addWorksheet('Data');
        dataSheet.addRows(processedData);

        const dataAdjSheet = workbook.addWorksheet('Data_adj');

        const headerRow = processedData[0] || [];
        const dataRows = processedData.slice(1);
        const totalResponses = dataRows.length;

        dataAdjSheet.addRow([]);
        dataAdjSheet.addRow([]);

        dataAdjSheet.addRow([
            'العبارات', '', 'موافق تماما', '', 'موافق', '', 'إلى حد ما', '',
            'غير موافق', '', 'غير موافق تماما', '', 'الاجمالي', 'الاتجاه العام',
            'إجمالي درجات العنصر', ''
        ]);

        dataAdjSheet.addRow([
            '', 'العدد', 'النسبة', 'العدد', 'النسبة', 'العدد', 'النسبة',
            'العدد', 'النسبة', 'العدد', 'النسبة', 'العدد', 'النسبة', '',
            'العدد', 'النسبة'
        ]);

        const categoryHeaders = {
            1: 'أولاً:سياسات القبول والتحويل والتوزيع',
            3: 'ثانياً: الإلتزام بمحتوى ومواعيد المحاضرات',
            4: 'ثالثاً:  طرق التدريس وتكنولوجيا التعليم',
            6: 'رابعاً: اسلوب معاملة أعضاء هيئة التدريس ومعاونيهم',
            7: 'خامساً: البيئة التعليمية للبرنامج',
            9: 'سادساً: التدريب الميدانى',
            14: 'سابعاً: المختبرات والمعامل وقاعات التدريس',
            16: 'ثامناً:أساليب التعليم والتعلم وتوجهات وفاعلية التعلم الذاتى',
            19: 'تاسعاً:الإرشاد الأكاديمى /  الساعات المكتبية',
            21: 'عاشراً: الأعمال الفصلية',
            23: 'الحادى عشر: الدروس الخصوصية',
            25: 'الثانى عشر: الكتاب الجامعى',
            27: 'الثالث عشر: الكثافة العددية',
            29: 'الرابع عشر: الأساليب المستخدمة في تقويم مخرجات التعليم والتعلم',
            33: 'الخامس عشر:الأنشطة الطلابية',
            36: 'السادس عشر: المنح الدراسية',
            37: 'السابع عشر: تشجيع التفوق والتميز',
            40: 'الثامن عشر: سياسات عدم التمييز والعدالة',
            42: 'التاسع عشر: التسهيلات المتاحة بالمكتبة',
            44: 'العشرون: فاعلية المشاركة فى اللجان والأنشطة الخاصة بالبرنامج',
            46: 'الحادي والعشرون: مصداقية إدارة البرنامج',
            47: 'الثاني والعشرون: الشكاوى والمقترحات',
            49: 'الثالث والعشرون: الخدمات المقدمة للمتعثرين دراسياً',
            50: 'الرابع والعشرون: الخدمات المقدمة لذوى الإحتياجات الخاصة'
        };

        let questionNumber = 0;
        const categoryRowsData = []; // Track category rows with their question data

        for (let colIndex = 0; colIndex < headerRow.length; colIndex++) {
            const questionName = headerRow[colIndex];

            if (questionName && questionName.toString().includes('مقترحات')) {
                continue;
            }

            questionNumber++;

            if (categoryHeaders[questionNumber]) {
                const categoryRow = dataAdjSheet.addRow([
                    categoryHeaders[questionNumber], '', '', '', '', '', '',
                    '', '', '', '', '', '', '', '', ''
                ]);

                // Store category row info for later average calculation
                categoryRowsData.push({
                    row: categoryRow,
                    questionData: []
                });

                categoryRow.eachCell((cell) => {
                    cell.fill = {
                        type: 'pattern',
                        pattern: 'solid',
                        fgColor: { argb: 'FFFFCCCC' }
                    };
                    cell.font = {
                        bold: true,
                        color: { argb: 'FF8B0000' }
                    };
                    cell.alignment = {
                        horizontal: 'right',
                        vertical: 'middle'
                    };
                });
            }

            let count5 = 0, count4 = 0, count3 = 0, count2 = 0, count1 = 0;

            dataRows.forEach(row => {
                const value = row[colIndex];
                if (value === 5) count5++;
                else if (value === 4) count4++;
                else if (value === 3) count3++;
                else if (value === 2) count2++;
                else if (value === 1) count1++;
            });

            const percent5 = totalResponses > 0 ? ((count5 / totalResponses) * 100).toFixed(2) + '%' : '0%';
            const percent4 = totalResponses > 0 ? ((count4 / totalResponses) * 100).toFixed(2) + '%' : '0%';
            const percent3 = totalResponses > 0 ? ((count3 / totalResponses) * 100).toFixed(2) + '%' : '0%';
            const percent2 = totalResponses > 0 ? ((count2 / totalResponses) * 100).toFixed(2) + '%' : '0%';
            const percent1 = totalResponses > 0 ? ((count1 / totalResponses) * 100).toFixed(2) + '%' : '0%';

            const weightedSum = (count5 * 5) + (count4 * 4) + (count3 * 3) + (count2 * 2) + (count1 * 1);
            const weightedAvg = Math.ceil(weightedSum / 5);
            const weightedPercent = totalResponses > 0
                ? (((weightedSum / 5) / totalResponses) * 100).toFixed(2) + '%'
                : '0.00%';

            const percentValue = totalResponses > 0 ? ((weightedSum / 5) / totalResponses) : 0;
            let direction = '';

            if (percentValue >= 0.2 && percentValue <= 0.36) {
                direction = 'عدم الموافقة تماماَ';
            } else if (percentValue >= 0.362 && percentValue <= 0.52) {
                direction = 'عدم الموافقة';
            } else if (percentValue >= 0.522 && percentValue <= 0.68) {
                direction = 'محــايدة';
            } else if (percentValue >= 0.682 && percentValue <= 0.84) {
                direction = 'المـوافقـة';
            } else if (percentValue > 0.84) {
                direction = 'الموافقة تماماَ';
            }

            dataAdjSheet.addRow([
                questionName, count5, percent5, count4, percent4, count3, percent3,
                count2, percent2, count1, percent1, weightedAvg, weightedPercent, direction,
                '', '' // Empty columns O and P for regular questions
            ]);

            // Store question data in current category
            if (categoryRowsData.length > 0) {
                const currentCategory = categoryRowsData[categoryRowsData.length - 1];
                currentCategory.questionData.push({
                    weightedAvg,
                    weightedPercent
                });
            }
        }

        // Calculate and fill averages for category rows
        categoryRowsData.forEach(categoryData => {
            const { row, questionData } = categoryData;

            if (questionData.length > 0) {
                // Calculate average count (column O)
                const avgCount = Math.round(
                    questionData.reduce((sum, q) => sum + q.weightedAvg, 0) / questionData.length
                );

                // Calculate average percentage (column P)
                const avgPercentValues = questionData.map(q => {
                    const percentStr = q.weightedPercent.replace('%', '');
                    return parseFloat(percentStr) || 0;
                });
                const avgPercent = (
                    avgPercentValues.reduce((sum, v) => sum + v, 0) / avgPercentValues.length
                ).toFixed(2) + '%';

                // Update columns O and P (columns 15 and 16)
                row.getCell(15).value = avgCount;
                row.getCell(16).value = avgPercent;
            }
        });

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Student_Satisfaction_Processed.xlsx';
        link.click();
        URL.revokeObjectURL(url);
    };

    const handleDownloadPDF = async () => {
        if (!processedData) return;

        setIsGeneratingPdf(true);
        try {
            const headerRow = processedData[0] || [];
            const dataRows = processedData.slice(1);
            const totalResponses = dataRows.length;

            const categoryHeaders = {
                1: 'أولاً:سياسات القبول والتحويل والتوزيع',
                3: 'ثانياً: الإلتزام بمحتوى ومواعيد المحاضرات',
                4: 'ثالثاً:  طرق التدريس وتكنولوجيا التعليم',
                6: 'رابعاً: اسلوب معاملة أعضاء هيئة التدريس ومعاونيهم',
                7: 'خامساً: البيئة التعليمية للبرنامج',
                9: 'سادساً: التدريب الميدانى',
                14: 'سابعاً: المختبرات والمعامل وقاعات التدريس',
                16: 'ثامناً:أساليب التعليم والتعلم وتوجهات وفاعلية التعلم الذاتى',
                19: 'تاسعاً:الإرشاد الأكاديمى /  الساعات المكتبية',
                21: 'عاشراً: الأعمال الفصلية',
                23: 'الحادى عشر: الدروس الخصوصية',
                25: 'الثانى عشر: الكتاب الجامعى',
                27: 'الثالث عشر: الكثافة العددية',
                29: 'الرابع عشر: الأساليب المستخدمة في تقويم مخرجات التعليم والتعلم',
                33: 'الخامس عشر:الأنشطة الطلابية',
                36: 'السادس عشر: المنح الدراسية',
                37: 'السابع عشر: تشجيع التفوق والتميز',
                40: 'الثامن عشر: سياسات عدم التمييز والعدالة',
                42: 'التاسع عشر: التسهيلات المتاحة بالمكتبة',
                44: 'العشرون: فاعلية المشاركة فى اللجان والأنشطة الخاصة بالبرنامج',
                46: 'الحادي والعشرون: مصداقية إدارة البرنامج',
                47: 'الثاني والعشرون: الشكاوى والمقترحات',
                49: 'الثالث والعشرون: الخدمات المقدمة للمتعثرين دراسياً',
                50: 'الرابع والعشرون: الخدمات المقدمة لذوى الإحتياجات الخاصة'
            };

            let questionNumber = 0;
            const categoryAverages = [];
            let currentCategoryQuestions = [];

            // Prepare analysis data for Page 5 (mimicking Data_adj sheet)
            const analysisData = [];

            // Add headers to analysisData (optional, but keeps structure consistent with Excel)
            analysisData.push(['العبارات', '', 'موافق تماما', '', 'موافق', '', 'إلى حد ما', '', 'غير موافق', '', 'غير موافق تماما', '', 'الاجمالي', 'الاتجاه العام', 'إجمالي درجات العنصر', '']);
            analysisData.push(['', 'العدد', 'النسبة', 'العدد', 'النسبة', 'العدد', 'النسبة', 'العدد', 'النسبة', 'العدد', 'النسبة', 'العدد', 'النسبة', '', 'العدد', 'النسبة']);

            // Track category rows indices in analysisData to update them later
            const categoryRowIndices = [];

            for (let colIndex = 0; colIndex < headerRow.length; colIndex++) {
                const questionName = headerRow[colIndex];

                if (questionName && questionName.toString().includes('مقترحات')) {
                    continue;
                }

                questionNumber++;

                // If we hit a new category
                if (categoryHeaders[questionNumber]) {
                    // Process previous category averages if any
                    if (currentCategoryQuestions.length > 0) {
                        const avgCount = Math.round(
                            currentCategoryQuestions.reduce((sum, q) => sum + q.weightedAvg, 0) / currentCategoryQuestions.length
                        );
                        const avgPercentValues = currentCategoryQuestions.map(q => {
                            const percentStr = q.weightedPercent.replace('%', '');
                            return parseFloat(percentStr) || 0;
                        });
                        const avgPercent = (
                            avgPercentValues.reduce((sum, v) => sum + v, 0) / avgPercentValues.length
                        ).toFixed(2);

                        categoryAverages.push({
                            count: avgCount,
                            percentage: avgPercent + '%'
                        });

                        // Update the previous category row in analysisData
                        if (categoryRowIndices.length > 0) {
                            const prevCatIndex = categoryRowIndices[categoryRowIndices.length - 1];
                            analysisData[prevCatIndex][14] = avgCount;
                            analysisData[prevCatIndex][15] = avgPercent + '%';
                        }
                    }
                    currentCategoryQuestions = [];

                    // Add new category row
                    const categoryRow = [categoryHeaders[questionNumber], '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''];
                    analysisData.push(categoryRow);
                    categoryRowIndices.push(analysisData.length - 1);
                }

                // Calculate question stats
                let count5 = 0, count4 = 0, count3 = 0, count2 = 0, count1 = 0;

                dataRows.forEach(row => {
                    const value = row[colIndex];
                    const numVal = parseInt(value);
                    if (numVal === 5) count5++;
                    else if (numVal === 4) count4++;
                    else if (numVal === 3) count3++;
                    else if (numVal === 2) count2++;
                    else if (numVal === 1) count1++;
                });

                const percent5 = totalResponses > 0 ? ((count5 / totalResponses) * 100).toFixed(2) + '%' : '0%';
                const percent4 = totalResponses > 0 ? ((count4 / totalResponses) * 100).toFixed(2) + '%' : '0%';
                const percent3 = totalResponses > 0 ? ((count3 / totalResponses) * 100).toFixed(2) + '%' : '0%';
                const percent2 = totalResponses > 0 ? ((count2 / totalResponses) * 100).toFixed(2) + '%' : '0%';
                const percent1 = totalResponses > 0 ? ((count1 / totalResponses) * 100).toFixed(2) + '%' : '0%';

                const weightedSum = (count5 * 5) + (count4 * 4) + (count3 * 3) + (count2 * 2) + (count1 * 1);
                const weightedAvg = Math.ceil(weightedSum / 5);
                const weightedPercent = totalResponses > 0
                    ? (((weightedSum / 5) / totalResponses) * 100).toFixed(2) + '%'
                    : '0.00%';

                const percentValue = totalResponses > 0 ? ((weightedSum / 5) / totalResponses) : 0;
                let direction = '';

                if (percentValue >= 0.2 && percentValue <= 0.36) {
                    direction = 'عدم الموافقة تماماَ';
                } else if (percentValue >= 0.362 && percentValue <= 0.52) {
                    direction = 'عدم الموافقة';
                } else if (percentValue >= 0.522 && percentValue <= 0.68) {
                    direction = 'محــايدة';
                } else if (percentValue >= 0.682 && percentValue <= 0.84) {
                    direction = 'المـوافقـة';
                } else if (percentValue > 0.84) {
                    direction = 'الموافقة تماماَ';
                }

                currentCategoryQuestions.push({
                    weightedAvg,
                    weightedPercent
                });

                // Add question row to analysisData
                analysisData.push([
                    questionName, count5, percent5, count4, percent4, count3, percent3,
                    count2, percent2, count1, percent1, weightedAvg, weightedPercent, direction,
                    '', ''
                ]);
            }

            // Don't forget the last category
            if (currentCategoryQuestions.length > 0) {
                const avgCount = Math.round(
                    currentCategoryQuestions.reduce((sum, q) => sum + q.weightedAvg, 0) / currentCategoryQuestions.length
                );
                const avgPercentValues = currentCategoryQuestions.map(q => {
                    const percentStr = q.weightedPercent.replace('%', '');
                    return parseFloat(percentStr) || 0;
                });
                const avgPercent = (
                    avgPercentValues.reduce((sum, v) => sum + v, 0) / avgPercentValues.length
                ).toFixed(2);

                categoryAverages.push({
                    count: avgCount,
                    percentage: avgPercent + '%'
                });

                // Update the last category row in analysisData
                if (categoryRowIndices.length > 0) {
                    const lastCatIndex = categoryRowIndices[categoryRowIndices.length - 1];
                    analysisData[lastCatIndex][14] = avgCount;
                    analysisData[lastCatIndex][15] = avgPercent + '%';
                }
            }

            // Filter recommendations (Percentage < 75%)
            const recommendations = [];
            // analysisData contains both category rows and question rows.
            // Question rows have data at index 12 (weightedPercent).
            // Category rows have data at index 15 (avgPercent), but we only want questions.
            // We can distinguish by checking if index 1 is a number (count5) or empty string (category row has empty string at index 1).

            analysisData.forEach(row => {
                // Check if it's a question row (index 1 should be a number/count)
                // Actually, category rows have empty string at index 1.
                // Question rows have count5 at index 1.
                if (typeof row[1] === 'number') {
                    const percentStr = row[12]; // weightedPercent e.g. "80.50%"
                    if (percentStr) {
                        const percentVal = parseFloat(percentStr.replace('%', ''));
                        if (percentVal < 75) {
                            // Calculate Total Count: Sum of counts (indices 1, 3, 5, 7, 9)
                            const totalCount = (row[1] || 0) + (row[3] || 0) + (row[5] || 0) + (row[7] || 0) + (row[9] || 0);

                            recommendations.push({
                                statement: row[0],
                                count: totalCount,
                                percentage: percentStr,
                                direction: row[13]
                            });
                        }
                    }
                }
            });

            console.log('Recommendations:', recommendations);
            console.log('Suggestions:', suggestions);

            await generateStudentSatisfactionPDF(processedData, logoPreview, basicData, categoryAverages, analysisData, suggestions, recommendations, showSuggestions);
        } catch (error) {
            console.error('Error generating PDF:', error);
            setError('حدث خطأ أثناء إنشاء ملف PDF: ' + error.message);
        } finally {
            setIsGeneratingPdf(false);
        }
    };

    const resetProcess = () => {
        setStep('upload');
        setFile(null);
        setProcessedData(null);
        setError('');

        // Clear localStorage
        localStorage.removeItem('satisfaction_step');
        localStorage.removeItem('satisfaction_processedData');
        localStorage.removeItem('satisfaction_basicData');
        // We might want to keep logoPreview as a preference, so not removing it
    };

    return (
        <div className="bg-white p-8 rounded-lg shadow-sm animate-fade-in-up">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold text-gray-800">استبيان رضا الطلاب</h1>
                <div className="flex gap-3">
                    <button
                        onClick={async () => {
                            try {
                                setIsGeneratingPdf(true);
                                let logoBase64 = null;
                                try {
                                    const response = await fetch('/ERU_Logo_Final.png');
                                    const blob = await response.blob();
                                    logoBase64 = await new Promise((resolve) => {
                                        const reader = new FileReader();
                                        reader.onloadend = () => resolve(reader.result);
                                        reader.readAsDataURL(blob);
                                    });
                                } catch (e) {
                                    console.error("Error loading logo for blank PDF", e);
                                }
                                await generateBlankStudentSatisfactionPDF(formConfig, logoBase64);
                            } catch (error) {
                                console.error("Error generating blank PDF", error);
                                setError('حدث خطأ أثناء إنشاء ملف PDF: ' + error.message);
                            } finally {
                                setIsGeneratingPdf(false);
                            }
                        }}
                        disabled={isGeneratingPdf}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isGeneratingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                        نموذج استبيان قياس رضا الطلاب
                    </button>

                    <button
                        onClick={handleCreateFormClick}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 transition-colors shadow-sm"
                    >
                        <FileText className="w-4 h-4" />
                        إنشاء فورم
                    </button>
                </div>
            </div>

            {/* Step 1: Upload */}
            {step === 'upload' && (
                <div className="space-y-6">
                    {/* Option 1: Google Sheets */}
                    <div className="p-6 bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-xl">
                        <h3 className="text-lg font-bold text-gray-800 mb-3 flex items-center gap-2">
                            <Table className="w-5 h-5 text-green-600" />
                            الربط مع Google Sheets (تلقائي)
                        </h3>
                        <p className="text-sm text-gray-600 mb-4">
                            اربط مباشرة مع Google Forms Responses بدون الحاجة لتنزيل الملف يدوياً
                        </p>

                        <div className="flex flex-wrap gap-3">
                            <button
                                onClick={handleGoogleSheetsLogin}
                                disabled={loadingSheets}
                                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors disabled:opacity-50"
                            >
                                {loadingSheets ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <LogIn className="w-4 h-4" />
                                )}
                                تسجيل الدخول واختيار Sheet
                            </button>

                            <button
                                onClick={() => setShowSheetsModal(true)}
                                className="flex items-center gap-2 px-4 py-2 bg-white text-green-700 border border-green-300 rounded-lg text-sm font-medium hover:bg-green-50 transition-colors"
                            >
                                <Link2 className="w-4 h-4" />
                                إدخال اللينك يدوياً
                            </button>
                        </div>
                    </div>

                    {/* Divider */}
                    <div className="flex items-center gap-4">
                        <div className="flex-1 h-px bg-gray-200"></div>
                        <span className="text-sm text-gray-400">أو</span>
                        <div className="flex-1 h-px bg-gray-200"></div>
                    </div>

                    {/* Option 2: File Upload */}
                    <div className="group border-2 border-dashed border-slate-300 rounded-2xl p-12 text-center cursor-pointer hover:border-indigo-500 hover:bg-indigo-50/30 transition-all duration-300 ease-in-out">
                        <label className="cursor-pointer flex flex-col items-center justify-center gap-4">
                            <div className="p-4 bg-slate-50 rounded-full group-hover:bg-white group-hover:shadow-md transition-all duration-300">
                                <Upload className="w-10 h-10 text-slate-400 group-hover:text-indigo-500 transition-colors" />
                            </div>
                            <div className="space-y-1">
                                <p className="text-base text-slate-600 font-medium">
                                    <span className="text-indigo-600 hover:underline">انقر للرفع</span> أو اسحب وأفلت الملف هنا
                                </p>
                                <p className="text-xs text-slate-400">XLSX, XLS (ملفات الإكسل فقط)</p>
                            </div>
                            <input
                                type="file"
                                className="hidden"
                                accept=".xlsx, .xls"
                                onChange={handleFileUpload}
                            />
                        </label>
                    </div>

                    {error && (
                        <div className="flex items-center justify-center p-3 text-red-600 bg-red-50 rounded-lg text-sm">
                            <AlertCircle className="w-4 h-4 ml-2" />
                            <span>{error}</span>
                        </div>
                    )}
                </div>
            )}

            {/* Google Sheets Modal */}
            {showSheetsModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[80vh] overflow-hidden animate-fade-in-up">
                        <div className="p-6 border-b border-gray-200">
                            <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                <Table className="w-5 h-5 text-green-600" />
                                اختيار Google Spreadsheet
                            </h3>
                        </div>

                        {/* Tabs */}
                        <div className="flex border-b border-gray-200">
                            <button
                                onClick={() => setSheetsTab('auto')}
                                className={`flex-1 px-4 py-3 text-sm font-medium ${sheetsTab === 'auto' ? 'text-green-600 border-b-2 border-green-600 bg-green-50' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                الـ Sheets بتاعتي
                            </button>
                            <button
                                onClick={() => setSheetsTab('manual')}
                                className={`flex-1 px-4 py-3 text-sm font-medium ${sheetsTab === 'manual' ? 'text-green-600 border-b-2 border-green-600 bg-green-50' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                إدخال اللينك يدوياً
                            </button>
                        </div>

                        <div className="p-6 max-h-96 overflow-y-auto">
                            {sheetsTab === 'auto' ? (
                                <>
                                    {sheetsAccessToken ? (
                                        spreadsheetsList.length > 0 ? (
                                            <div className="space-y-2">
                                                {spreadsheetsList.map((sheet) => (
                                                    <button
                                                        key={sheet.id}
                                                        onClick={() => handleSelectSpreadsheet(sheet.id)}
                                                        className="w-full p-4 text-right bg-gray-50 hover:bg-green-50 border border-gray-200 hover:border-green-300 rounded-lg transition-colors"
                                                    >
                                                        <div className="font-medium text-gray-800">{sheet.name}</div>
                                                        <div className="text-xs text-gray-500 mt-1">
                                                            آخر تعديل: {new Date(sheet.modifiedTime).toLocaleDateString('ar-EG')}
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="text-center py-8 text-gray-500">
                                                <Table className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                                                <p>لا توجد Spreadsheets</p>
                                            </div>
                                        )
                                    ) : (
                                        <div className="text-center py-8">
                                            <LogIn className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                                            <p className="text-gray-600 mb-4">سجل الدخول لعرض الـ Sheets بتاعتك</p>
                                            <button
                                                onClick={handleGoogleSheetsLogin}
                                                disabled={loadingSheets}
                                                className="px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700"
                                            >
                                                {loadingSheets ? 'جاري التحميل...' : 'تسجيل الدخول بـ Google'}
                                            </button>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="space-y-4">
                                    <p className="text-sm text-gray-600">
                                        أدخل لينك الـ Google Spreadsheet اللي فيه نتائج الاستبيان
                                    </p>
                                    <input
                                        type="text"
                                        value={manualSheetUrl}
                                        onChange={(e) => setManualSheetUrl(e.target.value)}
                                        placeholder="https://docs.google.com/spreadsheets/d/..."
                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                        dir="ltr"
                                    />
                                    <button
                                        onClick={handleManualSheetLoad}
                                        disabled={loading}
                                        className="w-full px-4 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50"
                                    >
                                        {loading ? 'جاري التحميل...' : 'تحميل البيانات'}
                                    </button>
                                    <p className="text-xs text-gray-500">
                                        ملاحظة: لازم الـ Sheet يكون عام (Anyone with the link can view) أو تكون مسجل الدخول
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="p-4 border-t border-gray-200 bg-gray-50">
                            <button
                                onClick={() => setShowSheetsModal(false)}
                                className="w-full px-4 py-2 text-gray-600 hover:text-gray-800 font-medium"
                            >
                                إلغاء
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Step 2: Processing */}
            {step === 'processing' && (
                <div className="p-12 bg-white border border-gray-100 rounded-lg shadow-sm flex flex-col items-center justify-center text-center">
                    <Loader2 className="w-16 h-16 text-indigo-600 animate-spin mb-6" />
                    <h3 className="text-xl font-bold text-gray-800">جاري تجهيز البيانات الاساسية...</h3>
                    <p className="text-slate-600 mt-2">يرجى الانتظار بينما نقوم بمعالجة الملف</p>
                </div>
            )}

            {/* Step 3: Form */}
            {step === 'form' && (
                <div className="bg-white p-6 border border-gray-200 rounded-lg shadow-sm animate-fade-in-up">
                    <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                        <FileSpreadsheet className="text-indigo-600 w-5 h-5" />
                        مراجعة وتعديل البيانات الأساسية
                    </h2>

                    <div className="mb-6 p-4 bg-gray-50 border border-gray-200 rounded-md">
                        <label className="block text-sm font-medium text-gray-700 mb-2">رفع شعار الجامعة</label>
                        <div className="flex items-center gap-4">
                            {logoPreview && (
                                <img src={logoPreview} alt="Logo Preview" className="h-12 w-12 object-contain border border-gray-300 rounded bg-white" />
                            )}
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleLogoUpload}
                                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">القسم العلمي</label>
                            <input
                                type="text"
                                value={basicData.department}
                                onChange={(e) => handleBasicDataChange('department', e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">اجمالي عدد الطلاب</label>
                            <input
                                type="number"
                                value={basicData.totalStudents}
                                onChange={(e) => handleBasicDataChange('totalStudents', e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                            />
                            {basicData.totalStudents && processedData && (
                                <p className="mt-1 text-xs text-slate-500">
                                    نسبة المشاركة: {Math.round(((processedData.length - 1) / parseInt(basicData.totalStudents)) * 100)}%
                                </p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">العام الدراسي</label>
                            <input
                                type="text"
                                value={basicData.academicYear}
                                onChange={(e) => handleBasicDataChange('academicYear', e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">القائم بالمراجعة</label>
                            <input
                                type="text"
                                value={basicData.reviewerName}
                                onChange={(e) => handleBasicDataChange('reviewerName', e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                            />
                        </div>
                    </div>

                    <div className="mt-6 mb-2">
                        <label className="flex items-center space-x-2 space-x-reverse cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={showSuggestions}
                                onChange={(e) => setShowSuggestions(e.target.checked)}
                                className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                            />
                            <span className="text-sm text-gray-700 font-medium">إظهار المقترحات الإضافية في التقرير</span>
                        </label>
                    </div>

                    <div className="mt-8 flex justify-end gap-3">
                        <button
                            onClick={() => setStep('upload')}
                            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-md"
                        >
                            إلغاء
                        </button>
                        <button
                            onClick={handleFormSubmit}
                            disabled={!basicData.department || !basicData.totalStudents || !basicData.academicYear || !basicData.reviewerName}
                            className={`px-6 py-2 text-sm text-white rounded-md shadow-sm font-semibold transition-colors ${!basicData.department || !basicData.totalStudents || !basicData.academicYear || !basicData.reviewerName
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-indigo-600 hover:bg-indigo-700'
                                }`}
                        >
                            إنشاء التقرير
                        </button>
                    </div>
                </div>
            )}

            {/* Step 4: Download */}
            {step === 'download' && (
                <div className="mt-8 text-center animate-fade-in-up">
                    <div className="flex flex-col items-center justify-center gap-4">
                        <div className="p-4 bg-green-50 border border-green-200 rounded-lg w-full max-w-md">
                            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-2" />
                            <h2 className="text-lg font-bold text-green-700 mb-1">تم معالجة البيانات بنجاح!</h2>
                            <p className="text-sm text-gray-600 mb-4">يمكنك الآن تحميل الملفات</p>

                            {error && (
                                <div className="mb-4 flex items-center justify-center p-2 text-red-600 bg-red-50 rounded-lg text-sm">
                                    <AlertCircle className="w-4 h-4 ml-2" />
                                    <span>{error}</span>
                                </div>
                            )}



                            <div className="flex flex-wrap gap-3 justify-center mb-4">
                                <button
                                    onClick={handleDownloadPDF}
                                    disabled={isGeneratingPdf}
                                    className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 transition-colors flex items-center gap-2 text-sm disabled:opacity-50"
                                >
                                    {isGeneratingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                                    {isGeneratingPdf ? 'جاري الإنشاء...' : 'تحميل PDF'}
                                </button>

                                <button
                                    onClick={resetProcess}
                                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50 hover:text-gray-900 transition-colors"
                                >
                                    <RefreshCw className="w-4 h-4" />
                                    رفع ملف آخر
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* Form Builder Modal */}
            {showFormBuilder && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 pt-[30px]">


                    {/* Modal Content */}
                    <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-xl max-h-[80vh] flex flex-col overflow-hidden transform transition-all scale-100 animate-fade-in-up border border-gray-100 mt-[30px]">
                        <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                            <h3 className="text-lg font-bold text-gray-800">إعداد نموذج جوجل</h3>
                            <button onClick={() => setShowFormBuilder(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                                <span className="text-2xl leading-none">&times;</span>
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto custom-scrollbar">
                            <div className="mb-6">
                                <label className="block text-sm font-semibold text-gray-700 mb-2">عنوان النموذج</label>
                                <input
                                    type="text"
                                    value={formConfig.title}
                                    onChange={(e) => setFormConfig({ ...formConfig, title: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all mb-4"
                                />
                                <label className="block text-sm font-semibold text-gray-700 mb-2">وصف النموذج</label>
                                <textarea
                                    value={formConfig.description}
                                    onChange={(e) => setFormConfig({ ...formConfig, description: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all h-24 resize-none"
                                    placeholder="أدخل وصف الاستبيان..."
                                />
                            </div>

                            {/* Sections */}
                            <div className="space-y-4">
                                {formConfig.sections.map((section, sectionIdx) => (
                                    <div key={sectionIdx} className="bg-white border-2 border-indigo-100 rounded-xl p-4 hover:border-indigo-300 transition-colors">
                                        {/* Section Header */}
                                        <div className="flex items-center gap-2 mb-3 pb-3 border-b border-gray-100">
                                            <List className="w-5 h-5 text-indigo-600" />
                                            <input
                                                type="text"
                                                value={section.title}
                                                onChange={(e) => {
                                                    const newSections = [...formConfig.sections];
                                                    newSections[sectionIdx].title = e.target.value;
                                                    setFormConfig({ ...formConfig, sections: newSections });
                                                }}
                                                className="flex-1 px-2 py-1 font-bold text-indigo-700 bg-transparent border-none focus:ring-0"
                                                placeholder="عنوان المستوى"
                                            />
                                            <button
                                                onClick={() => {
                                                    const newSections = formConfig.sections.filter((_, i) => i !== sectionIdx);
                                                    setFormConfig({ ...formConfig, sections: newSections });
                                                }}
                                                className="text-gray-400 hover:text-red-500 p-1 transition-colors"
                                                title="حذف المستوى"
                                            >
                                                &times;
                                            </button>
                                        </div>

                                        {/* Questions in this section */}
                                        <div className="space-y-2 mb-2">
                                            {section.questions.map((q, qIdx) => {
                                                // Check if next question is a header or end of list
                                                const nextQ = section.questions[qIdx + 1];
                                                const isLastInAxis = !nextQ || nextQ.type === 'header';
                                                // Find the header index for this question (look backwards)
                                                let headerIdx = -1;
                                                for (let i = qIdx; i >= 0; i--) {
                                                    if (section.questions[i].type === 'header') {
                                                        headerIdx = i;
                                                        break;
                                                    }
                                                }

                                                return (
                                                    <div key={qIdx}>
                                                        {q.type === 'header' ? (
                                                            // Header question - display as prominent title
                                                            <div className="flex gap-2 items-center bg-indigo-50 p-3 rounded-lg border-2 border-indigo-200 mt-3">
                                                                <input
                                                                    type="text"
                                                                    value={q.title}
                                                                    onChange={(e) => {
                                                                        const newSections = [...formConfig.sections];
                                                                        newSections[sectionIdx].questions[qIdx].title = e.target.value;
                                                                        setFormConfig({ ...formConfig, sections: newSections });
                                                                    }}
                                                                    className="flex-1 px-3 py-2 bg-white border border-indigo-300 rounded text-sm font-bold text-indigo-900 focus:ring-indigo-500 focus:border-indigo-500"
                                                                    placeholder="عنوان المحور"
                                                                />
                                                                <button
                                                                    onClick={() => {
                                                                        const newSections = [...formConfig.sections];
                                                                        newSections[sectionIdx].questions = newSections[sectionIdx].questions.filter((_, i) => i !== qIdx);
                                                                        setFormConfig({ ...formConfig, sections: newSections });
                                                                    }}
                                                                    className="text-gray-400 hover:text-red-500 p-1 transition-colors text-sm"
                                                                    title="حذف العنوان"
                                                                >
                                                                    &times;
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            // Regular question
                                                            <div>
                                                                <div className="flex gap-2 items-center bg-gray-50 p-2 rounded-lg border border-gray-200">
                                                                    <span className="text-gray-400 text-xs font-medium w-5 text-center">{qIdx + 1}</span>
                                                                    <input
                                                                        type="text"
                                                                        value={q.title}
                                                                        onChange={(e) => {
                                                                            const newSections = [...formConfig.sections];
                                                                            newSections[sectionIdx].questions[qIdx].title = e.target.value;
                                                                            setFormConfig({ ...formConfig, sections: newSections });
                                                                        }}
                                                                        className="flex-1 px-2 py-1 bg-white border border-gray-200 rounded text-xs focus:ring-indigo-500 focus:border-indigo-500"
                                                                        placeholder="نص السؤال"
                                                                    />
                                                                    {q.type === 'choice' && (
                                                                        <div className="flex items-center gap-1 text-xs text-gray-500" title="اختيار إجابة واحدة">
                                                                            <CheckCircle className="w-3 h-3" />
                                                                        </div>
                                                                    )}
                                                                    <button
                                                                        onClick={() => {
                                                                            const newSections = [...formConfig.sections];
                                                                            newSections[sectionIdx].questions = newSections[sectionIdx].questions.filter((_, i) => i !== qIdx);
                                                                            setFormConfig({ ...formConfig, sections: newSections });
                                                                        }}
                                                                        className="text-gray-400 hover:text-red-500 p-1 transition-colors text-xs"
                                                                        title="حذف السؤال"
                                                                    >
                                                                        &times;
                                                                    </button>
                                                                </div>
                                                                {/* Show add button after last question in this axis */}
                                                                {isLastInAxis && headerIdx >= 0 && (
                                                                    <button
                                                                        onClick={() => {
                                                                            const newSections = [...formConfig.sections];
                                                                            // Insert new question right after current question
                                                                            newSections[sectionIdx].questions.splice(qIdx + 1, 0, { title: '', type: 'choice' });
                                                                            setFormConfig({ ...formConfig, sections: newSections });
                                                                        }}
                                                                        className="w-full mt-1 py-1.5 text-xs text-indigo-600 hover:text-indigo-700 font-medium flex items-center justify-center gap-1 border border-dashed border-indigo-300 rounded-lg hover:bg-indigo-50 transition-colors"
                                                                    >
                                                                        <span className="text-sm">+</span> إضف سؤال
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>

                                    </div>
                                ))}

                            </div>
                        </div>

                        <div className="p-5 border-t border-gray-100 flex justify-end gap-3 bg-gray-50/50">
                            <button
                                onClick={() => setShowFormBuilder(false)}
                                className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                            >
                                إلغاء
                            </button>
                            <button
                                onClick={handleConfirmCreate}
                                disabled={loading}
                                className="px-6 py-2 text-sm font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-md hover:shadow-lg transition-all flex items-center gap-2"
                            >
                                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                                {loading ? 'جاري الإنشاء...' : 'تأكيد وإنشاء النموذج'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Success Modal */}
            {showSuccessModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">


                    {/* Modal Content */}
                    <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md transform transition-all scale-100 animate-fade-in-up border border-gray-100 overflow-hidden">
                        {/* Success Header */}
                        <div className="bg-gradient-to-r from-green-500 to-emerald-600 p-6 text-center">
                            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-3 shadow-lg">
                                <CheckCircle className="w-10 h-10 text-green-500" />
                            </div>
                            <h3 className="text-2xl font-bold text-white mb-2">تم إنشاء الاستبيان بنجاح!</h3>
                            <p className="text-green-50 text-sm">يمكنك الآن مشاركة الرابط مع الطلاب</p>
                        </div>

                        {/* URL Section */}
                        <div className="p-6">
                            <label className="block text-sm font-semibold text-gray-700 mb-2">رابط الاستبيان</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={formUrl}
                                    readOnly
                                    className="flex-1 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-green-500"
                                />
                                <button
                                    onClick={() => {
                                        navigator.clipboard.writeText(formUrl);
                                        // Optional: Show a brief "Copied!" message
                                        const btn = event.target.closest('button');
                                        const originalText = btn.innerHTML;
                                        btn.innerHTML = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>';
                                        setTimeout(() => {
                                            btn.innerHTML = originalText;
                                        }, 2000);
                                    }}
                                    className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors flex items-center gap-2 text-sm font-medium shadow-sm"
                                    title="نسخ الرابط"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                    </svg>
                                    نسخ
                                </button>
                            </div>

                            {/* Action Buttons */}
                            <div className="mt-6 flex gap-3">
                                <button
                                    onClick={() => {
                                        window.open(formUrl, '_blank');
                                    }}
                                    className="flex-1 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2 text-sm font-medium shadow-sm"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                    </svg>
                                    فتح الاستبيان
                                </button>
                                <button
                                    onClick={() => setShowSuccessModal(false)}
                                    className="flex-1 px-4 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg transition-colors text-sm font-medium"
                                >
                                    إغلاق
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
};

export default StudentSatisfaction;
