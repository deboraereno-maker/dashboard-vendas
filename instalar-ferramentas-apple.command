#!/bin/bash

echo "Iniciando a instalação das ferramentas oficiais da Apple..."
/usr/bin/xcode-select --install

echo
echo "Se uma janela do macOS apareceu, clique em Instalar e aceite os termos."
echo "Depois que a instalação terminar, você pode fechar esta janela."
read -r -p "Pressione Enter para fechar."
