-- Spectre build 173322; derived from the verified loaded image.
function Register()
    return "48 89 5C 24 08 48 89 74 24 10 48 89 7C 24 18 41 56 48 83 EC 20 48 8B DA 4C 8B F1 E8 70 FF FF FF 41 83 3E 00 48 8B F0 0F"
end
function OnMatchFound(address)
    return address
end
