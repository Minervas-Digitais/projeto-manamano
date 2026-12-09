import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import ButtonCustom from '../ButtonCustom/ButtonCustom';

type NoAccessStateProps = {
  text: string;
  onEnterCode: () => void;
  testID?: string;
};

export default function NoAccessState({
  text,
  onEnterCode,
  testID = 'no-access-state',
}: NoAccessStateProps) {
  return (
    <View testID={testID} style={styles.container}>
      <Text testID={`${testID}-title`} style={styles.title}>
        {text}
      </Text>
      <Text style={styles.subtitle}>
        Você poderá acessar este conteúdo depois de entrar no grupo com um código de convite.
      </Text>
      <ButtonCustom
        backColor="#EF4036"
        fontColor="#FFFFFF"
        border={false}
        text="Entrar com código"
        onPress={onEnterCode}
        testID={`${testID}-enter-code`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    gap: 20,
    backgroundColor: '#f2f6fa',
  },
  title: {
    fontSize: 18,
    fontFamily: 'inter-bold',
    color: '#3F3D3D',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    fontFamily: 'inter-regular',
    color: '#8F8F8F',
    textAlign: 'center',
  },
});
