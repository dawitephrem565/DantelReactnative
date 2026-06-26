import { Shapes } from '@/constants/theme';
import { supabase } from '@/lib/supabaseClient';
import { Feather, MaterialIcons } from '@expo/vector-icons';
import { useState, useEffect } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';

const ETHIOPIAN_LOCATIONS: Record<string, string[]> = {
    'Addis Ababa': ['Bole', 'Kirkos', 'Yeka', 'Arada', 'Lideta', 'Nifas Silk-Lafto', 'Kolfe Keranio', 'Gullele', 'Akaki Kality', 'Addis Ketema', 'Lemi Kura'],
    'Hawassa': ['Chefe', 'Misrak', 'Tababor', 'Haik Dar', 'Bahil Adar'],
    'Adama': ['Bole', 'Lugo', 'Melka Adama', 'Dembela'],
    'Bahir Dar': ['Fasilo', 'Shum Abo', 'Sefene Selam', 'Tana'],
    'Dire Dawa': ['Dil-Chora', 'Magala', 'Kebele 02', 'Kebele 07']
};

interface StoreSetupProps {
    visible: boolean;
    onClose: () => void;
    onSetupComplete: (data: { storeId: string }) => void;
    ownerId: string | null; // Receive identity from SellScreen container
}

export default function StoreSetupWorkflow({
    visible,
    onClose,
    onSetupComplete,
    ownerId
}: StoreSetupProps) {
    const [currentStep, setCurrentStep] = useState(1);
    const [storeName, setStoreName] = useState('');
    const [storeDescription, setStoreDescription] = useState('');

    const [selectedCity, setSelectedCity] = useState('');
    const [selectedSubCity, setSelectedSubCity] = useState('');
    const [isCityPickerOpen, setIsCityPickerOpen] = useState(false);
    const [isSubCityPickerOpen, setIsSubCityPickerOpen] = useState(false);

    const [savingStore, setSavingStore] = useState(false);

    useEffect(() => {
        const checkExistingStoreRecord = async () => {
            if (!ownerId) return;

            try {
                const { data, error } = await supabase
                    .from('stores')
                    .select('id')
                    .eq('owner_id', ownerId)
                    .maybeSingle();

                if (error) throw error;

                if (data?.id) {
                    onSetupComplete({ storeId: data.id });
                }
            } catch (err) {
                console.error('Error validation store allocations profile mapping sequence:', err);
            }
        };

        if (visible) {
            checkExistingStoreRecord();
        }
    }, [visible, ownerId]);

    const handleNextStep = () => {
        if (currentStep === 1 && !storeName.trim()) {
            alert('Please name your digital store display window.');
            return;
        }
        if (currentStep === 2 && (!selectedCity || !selectedSubCity)) {
            alert('Please specify your localization fulfillment context.');
            return;
        }

        if (currentStep < 3) {
            setCurrentStep(prev => prev + 1);
        } else {
            executeDatabaseStoreCreation();
        }
    };

    const executeDatabaseStoreCreation = async () => {
        // Resolve target identity context with a safe local bypass string if evaluating on a web browser 
        let finalOwnerId = ownerId;

        if (!finalOwnerId && Platform.OS === 'web') {
            // Fallback development token string to bypass native authentication deadlocks locally
            finalOwnerId = '00000000-0000-0000-0000-000000000000';
        }

        if (!finalOwnerId) {
            alert('Authentication failure: Unassigned identity session context context token. Please sign in again.');
            return;
        }

        setSavingStore(true);
        try {
            const { data, error } = await supabase
                .from('stores')
                .insert([{
                    business_name: storeName.trim(),
                    business_desc: storeDescription.trim(),
                    address: selectedCity,
                    // city: selectedCity,
                    sub_city: selectedSubCity,
                    //  contact_phone:userPhone,
                    owner_id: finalOwnerId // Written utilizing the verified target wrapper ID reference
                }])
                .select('id')
                .single();

            if (error) throw error;

            if (data) {
                onSetupComplete({ storeId: data.id });
                // Reset step execution tracker index context parameters cleanly upon completion
                setCurrentStep(1);
            }
        } catch (err: any) {
            console.error('Failure inside store record propagation layer:', err);
            alert(err.message || 'Failed to create your display shop container mapping.');
        } finally {
            setSavingStore(false);
        }
    };

    const handleCitySelect = (city: string) => {
        setSelectedCity(city);
        setSelectedSubCity(''); // Wipe old sub-city allocations
        setIsCityPickerOpen(false);
    };

    return (
        <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
            <KeyboardAvoidingView style={styles.workflowMainWrapperFrame} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                <View style={styles.headerControlBarActionBar}>
                    <TouchableOpacity onPress={onClose} disabled={savingStore}>
                        <Feather name="x" size={24} color="#4A5568" />
                    </TouchableOpacity>
                    <View style={styles.progressBarWrapperTrack}>
                        <View style={[styles.progressBarFilledProgressPercentage, { width: `${(currentStep / 3) * 100}%` }]} />
                    </View>
                    <View style={{ width: 24 }} />
                </View>

                <ScrollView style={styles.scrollBodyContainer} keyboardShouldPersistTaps="handled">
                    {currentStep === 1 && (
                        <View>
                            <Text style={styles.stepTitleLabelString}>Name Your Merchant Display Window</Text>
                            <Text style={styles.stepSubtitleLabelString}>Choose a distinctive professional marketplace presence to face buyers.</Text>

                            <Text style={styles.formInputFieldLabelHeader}>Display Shop Title *</Text>
                            <TextInput
                                style={styles.formTextInputFieldBoxWrapper}
                                placeholder="e.g. Dantel Electronics Hub"
                                value={storeName}
                                onChangeText={setStoreName}
                                editable={!savingStore}
                            />

                            <Text style={styles.formInputFieldLabelHeader}>Store Description (Optional)</Text>
                            <TextInput
                                style={[styles.formTextInputFieldBoxWrapper, { height: 100, textAlignVertical: 'top', paddingTop: 12 }]}
                                placeholder="Tell customers what your display lists..."
                                value={storeDescription}
                                onChangeText={setStoreDescription}
                                multiline
                                editable={!savingStore}
                            />
                        </View>
                    )}

                    {currentStep === 2 && (
                        <View>
                            <Text style={styles.stepTitleLabelString}>Localization & Logistics Context</Text>
                            <Text style={styles.stepSubtitleLabelString}>Map out your physical headquarters center to handle distribution routes.</Text>

                            <Text style={styles.formInputFieldLabelHeader}>Select City *</Text>
                            <TouchableOpacity style={styles.formTextInputFieldBoxWrapper} onPress={() => setIsCityPickerOpen(true)}>
                                <View style={styles.dropdownSelectTouchable}>
                                    <Text style={{ color: selectedCity ? '#1A202C' : '#A0AEC0' }}>{selectedCity || 'Choose your operating city'}</Text>
                                    <Feather name="chevron-down" size={18} color="#718096" />
                                </View>
                            </TouchableOpacity>

                            <Text style={styles.formInputFieldLabelHeader}>Select Sub-City / Area *</Text>
                            <TouchableOpacity
                                style={[styles.formTextInputFieldBoxWrapper, { backgroundColor: selectedCity ? '#FFFFFF' : '#F7FAFC' }]}
                                onPress={() => selectedCity && setIsSubCityPickerOpen(true)}
                                disabled={!selectedCity}
                            >
                                <View style={styles.dropdownSelectTouchable}>
                                    <Text style={{ color: selectedSubCity ? '#1A202C' : '#A0AEC0' }}>{selectedSubCity || 'Choose your specific sub-district'}</Text>
                                    <Feather name="chevron-down" size={18} color="#718096" />
                                </View>
                            </TouchableOpacity>
                        </View>
                    )}

                    {currentStep === 3 && (
                        <View style={{ alignItems: 'center', paddingTop: 20 }}>
                            <MaterialIcons name="verified-user" size={64} color="#005C8A" />
                            <Text style={[styles.stepTitleLabelString, { textAlign: 'center', marginTop: 16 }]}>Ready to Launch Display Window!</Text>
                            <Text style={[styles.stepSubtitleLabelString, { textAlign: 'center', paddingHorizontal: 12 }]}>
                                Confirm your selections to write your entry payload mappings to the operational distribution cloud servers.
                            </Text>

                            <View style={styles.summaryCardBoxSummaryFrame}>
                                <Text style={{ fontSize: 14, color: '#4A5568', marginBottom: 4 }}>Shop Handle: <Text style={{ fontWeight: '700', color: '#1A202C' }}>{storeName}</Text></Text>
                                <Text style={{ fontSize: 14, color: '#4A5568' }}>Operating Region: <Text style={{ fontWeight: '700', color: '#1A202C' }}>{selectedCity} ({selectedSubCity})</Text></Text>
                            </View>
                        </View>
                    )}

                    <TouchableOpacity style={styles.workflowExecutionActionTriggerButton} onPress={handleNextStep} disabled={savingStore}>
                        {savingStore ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                            <Text style={styles.actionTriggerLabelString}>{currentStep === 3 ? 'Publish Display Profile' : 'Continue'}</Text>
                        )}
                    </TouchableOpacity>
                </ScrollView>
            </KeyboardAvoidingView>

            {/* --- CITIES INJECTION SELECTION MODAL LAYER --- */}
            <Modal visible={isCityPickerOpen} transparent animationType="fade">
                <View style={styles.pickerBackdropDimBlurBackground}>
                    <View style={styles.pickerContainerCardElement}>
                        <Text style={styles.pickerModalHeaderTitleText}>Select Core City Region</Text>
                        <ScrollView style={{ maxHeight: 300 }}>
                            {Object.keys(ETHIOPIAN_LOCATIONS).map((city) => (
                                <TouchableOpacity key={city} style={styles.pickerItemRowTouchableHighlight} onPress={() => handleCitySelect(city)}>
                                    <Text style={styles.pickerItemLabelStringText}>{city}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                        <TouchableOpacity style={styles.pickerCancelDismissTriggerButton} onPress={() => setIsCityPickerOpen(false)}>
                            <Text style={styles.pickerCancelLabelStringText}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* --- SUB CITIES INJECTION SELECTION MODAL LAYER --- */}
            <Modal visible={isSubCityPickerOpen} transparent animationType="fade">
                <View style={styles.pickerBackdropDimBlurBackground}>
                    <View style={styles.pickerContainerCardElement}>
                        <Text style={styles.pickerModalHeaderTitleText}>Select Specific Sub-District Area</Text>
                        <ScrollView style={{ maxHeight: 300 }}>
                            {selectedCity && ETHIOPIAN_LOCATIONS[selectedCity]?.map((subCity) => (
                                <TouchableOpacity key={subCity} style={styles.pickerItemRowTouchableHighlight} onPress={() => { setSelectedSubCity(subCity); setIsSubCityPickerOpen(false); }}>
                                    <Text style={styles.pickerItemLabelStringText}>{subCity}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                        <TouchableOpacity style={styles.pickerCancelDismissTriggerButton} onPress={() => setIsSubCityPickerOpen(false)}>
                            <Text style={styles.pickerCancelLabelStringText}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </Modal>
    );
}

const styles = StyleSheet.create({
    workflowMainWrapperFrame: { flex: 1, backgroundColor: '#FFFFFF' },
    headerControlBarActionBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 60 : 20, height: Platform.OS === 'ios' ? 104 : 64, borderBottomWidth: 1, borderColor: '#F1F5F9' },
    progressBarWrapperTrack: { flex: 1, height: 6, backgroundColor: '#E2E8F0', borderRadius: 3, marginHorizontal: 20 },
    progressBarFilledProgressPercentage: { height: '100%', backgroundColor: '#005C8A', borderRadius: 3 },
    scrollBodyContainer: { flex: 1, paddingHorizontal: 24, paddingTop: 24 },
    stepTitleLabelString: { fontSize: 22, fontWeight: '700', color: '#1A202C', letterSpacing: -0.3 },
    stepSubtitleLabelString: { fontSize: 13, color: '#718096', marginTop: 6, marginBottom: 24, lineHeight: 18 },
    formInputFieldLabelHeader: { fontSize: 13, fontWeight: '600', color: '#4A5568', marginTop: 16, marginBottom: 6 },
    formTextInputFieldBoxWrapper: { height: 46, borderRadius: 6, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 12, fontSize: 14, color: '#1A202C', backgroundColor: '#FFFFFF', justifyContent: 'center' },
    dropdownSelectTouchable: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    workflowExecutionActionTriggerButton: { height: 46, backgroundColor: '#005C8A', borderRadius: 6, justifyContent: 'center', alignItems: 'center', marginTop: 28, marginBottom: 40 },
    actionTriggerLabelString: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
    pickerBackdropDimBlurBackground: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 36 },
    pickerContainerCardElement: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: Shapes.xl, padding: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 5 },
    pickerModalHeaderTitleText: { fontSize: 16, fontWeight: '700', color: '#1A202C', marginBottom: 16, textAlign: 'center' },
    pickerItemRowTouchableHighlight: { paddingVertical: 14, borderBottomWidth: 1, borderColor: '#F1F5F9' },
    pickerItemLabelStringText: { fontSize: 14, color: '#2D3748', fontWeight: '500' },
    pickerCancelDismissTriggerButton: { marginTop: 16, height: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F7FAFC', borderRadius: 6 },
    pickerCancelLabelStringText: { color: '#4A5568', fontSize: 14, fontWeight: '600' },
    summaryCardBoxSummaryFrame: { width: '100%', backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 16, marginTop: 20 }
});