; Pergunta se cria o atalho na Área de Trabalho (só na primeira instalação)
!macro customInstall
  ${ifNot} ${isUpdated}
    IfSilent pular_atalho
    IfFileExists "$DESKTOP\Rush PoE 1.lnk" pular_atalho
    MessageBox MB_YESNO|MB_ICONQUESTION "Criar um atalho do Rush PoE 1 na Área de Trabalho?" IDNO pular_atalho
      CreateShortCut "$DESKTOP\Rush PoE 1.lnk" "$INSTDIR\Rush PoE 1.exe" "" "$INSTDIR\Rush PoE 1.exe" 0
    pular_atalho:
  ${endIf}
!macroend

; Remove o atalho da Área de Trabalho ao desinstalar (seus dados e progresso ficam guardados)
!macro customUnInstall
  ${ifNot} ${isUpdated}
    Delete "$DESKTOP\Rush PoE 1.lnk"
  ${endIf}
!macroend
