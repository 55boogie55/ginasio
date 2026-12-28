import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ProgressoScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Progresso</Text>
        <Text style={styles.subtitle}>Peso, fotos e evolução de força</Text>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>O que vai entrar aqui</Text>
          <Text style={styles.item}>• Histórico e gráfico do peso corporal</Text>
          <Text style={styles.item}>• Fotos de progresso por data (guardadas no telemóvel)</Text>
          <Text style={styles.item}>• Medidas corporais</Text>
          <Text style={styles.item}>• Gráficos de 1RM estimado e volume por exercício</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 16, paddingBottom: 32 },
  title: { color: '#F8FAFC', fontSize: 30, fontWeight: '700' },
  subtitle: { color: '#94A3B8', fontSize: 14, marginBottom: 16 },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 10,
  },
  item: { color: '#CBD5E1', fontSize: 14, lineHeight: 22, marginBottom: 4 },
});
